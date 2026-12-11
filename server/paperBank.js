// The past-paper bank: solved past papers that students chose to share, by
// course and university, so the next class can find them. Served through
// /api/library?bank=1 (server/library.js), to stay within Vercel's function
// limit.
//
//   GET  ?bank=1                     { papers: [summary], courses: [{ course, count }] }
//                                    the newest papers and every course with any
//   GET  ?bank=1&course=EEE 207      { papers: [summary], asked } that course's papers, and
//                                    how many students asked for it
//   GET  ?bank=1&id=<id>             { paper } one paper, with its questions
//   POST ?bank=1 { paper }           share a solved paper (signed in) -> { id, existing }
//   POST ?bank=1&report=<id> { reason }    report a problem (signed in)
//   POST ?bank=1&ask=1 { course, university }  ask for a paper the bank hasn't got -> { asked, emailed }
//                                    (signed in with an email: we email them when one is shared)
//   GET  ?bank=1&admin=1             reported and hidden papers, and the most-asked
//                                    courses (admins)
//   POST ?bank=1&hide=<id> / &show=<id>    hide or bring back a paper (admins)
//   POST ?bank=1&practice=1 { paper }      add a practice paper (admins): questions StudyPack
//                                    wrote from course material, labelled as practice, not
//                                    a real exam. No university or session, no arrival emails,
//                                    and a course with only practice papers can still be asked for.
//
// Browsing needs no account, so a shared link works for anyone. Only the
// questions and Neo's working are shared, never the pages or photos, and the
// sharer stays anonymous (their account id is kept for moderation only).
// A paper reported by REPORTS_TO_HIDE different students is hidden until an
// admin looks at it.
//
// In Upstash: one hash of summaries (studypack:bank:index), one key per paper
// (studypack:bank:paper:<id>), a set of reporters per paper, a key per paper
// fingerprint so the same paper isn't listed twice, and a daily share count
// per account. Asking for a paper needs no account: each student (account,
// or a hashed IP address when signed out) counts once per course, in one hash
// of courses (studypack:bank:asks). Signed-in students who asked are kept per
// course (studypack:bank:watch:<course>) and emailed once when the first new
// paper for it is shared; then the list is cleared.
import { createHash, randomBytes } from 'node:crypto'
import { emailProvider, sendEmail as defaultSendEmail } from './email.js'
import { sendJson } from './http.js'
import { isAdmin } from './referrals.js'
import { isDeployed, memoryStore, redisFromEnv, upstashStore } from './usageLimits.js'
import { cleanCourse, cleanYear } from '../src/lib/paperBank.js'

export { cleanCourse, cleanYear }

const INDEX = 'studypack:bank:index'
const paperKey = (id) => `studypack:bank:paper:${id}`
const reportsKey = (id) => `studypack:bank:reports:${id}`
const printKey = (print) => `studypack:bank:print:${print}`
const sharesKey = (user, day) => `studypack:bank:shares:${user}:${day}`
const ASKS = 'studypack:bank:asks'
const askedKey = (who, course) => `studypack:bank:asked:${who}:${course}`
const askDayKey = (who, day) => `studypack:bank:askday:${who}:${day}`
const watchKey = (course) => `studypack:bank:watch:${course}`
const MAX_EMAILS = 200

export const MAX_QUESTIONS = 40
export const SHARES_PER_DAY = 10
export const REPORTS_TO_HIDE = 3
export const ASKS_PER_DAY = 20
const ASK_MEMORY = 180 * 24 * 60 * 60
const WANTED_LIMIT = 8
const LIST_LIMIT = 60
const MAX_TEXT = 6000
const MAX_STEPS = 30
const ID = /^[a-z0-9]{6,24}$/
const DAY = 24 * 60 * 60
export const PRACTICE_BY = 'StudyPack'
export const REPORT_REASONS = ['wrong', 'unreadable', 'not-a-paper', 'personal']

function clientIp(req) {
  const forwarded = req.headers?.['x-forwarded-for']
  return (typeof forwarded === 'string' && forwarded.split(',')[0].trim()) || req.socket?.remoteAddress || 'unknown'
}

export function bankStoreFromEnv(env = process.env) {
  const redis = redisFromEnv(env)
  if (redis) return upstashStore(redis)
  return isDeployed(env) ? null : memoryStore()
}

const clean = (value, max) =>
  typeof value === 'string'
    ? value
        // oxlint-disable-next-line no-control-regex -- strips control characters
        .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
        .trim()
        .slice(0, max)
    : ''

// A shared paper from what the student sent, or an error message.
export function validatePaper(input, { practice = false } = {}) {
  if (!input || typeof input !== 'object') return { error: 'Missing paper.' }
  const course = cleanCourse(clean(input.course, 80))
  const university = practice ? PRACTICE_BY : clean(input.university, 80).replace(/\s+/g, ' ')
  if (course.length < 3) return { error: 'Add the course code, e.g. EEE 207.' }
  if (university.length < 2) return { error: 'Add the university.' }
  const raw = Array.isArray(input.questions) ? input.questions.slice(0, MAX_QUESTIONS) : []
  const questions = raw
    .map((q) => ({
      number: clean(String(q?.number ?? ''), 12),
      question: clean(q?.question, MAX_TEXT),
      marks: clean(q?.marks, 30),
      topic: clean(q?.topic, 120),
      steps: (Array.isArray(q?.steps) ? q.steps : []).slice(0, MAX_STEPS).map((s) => clean(s, MAX_TEXT)).filter(Boolean),
      answer: clean(q?.answer, MAX_TEXT),
      tip: clean(q?.tip, 1000),
    }))
    .filter((q) => q.question && (q.answer || q.steps.length))
  if (!questions.length) return { error: 'This paper has no solved questions to share.' }
  return {
    paper: {
      title: clean(input.title, 140) || `${course} ${practice ? 'practice questions' : 'past questions'}`,
      course,
      university,
      year: practice ? '' : cleanYear(input.year),
      questions,
      ...(practice && { practice: true }),
    },
  }
}

// The same questions from the same course and university count as one paper.
export function fingerprint(paper) {
  const text = [paper.course, paper.university.toLowerCase(), ...paper.questions.map((q) => q.question.toLowerCase().replace(/\W+/g, ''))].join('\n')
  return createHash('sha256').update(text).digest('hex').slice(0, 32)
}

const summaryOf = (paper) => ({
  id: paper.id,
  title: paper.title,
  course: paper.course,
  university: paper.university,
  year: paper.year,
  count: paper.questions.length,
  topics: [...new Set(paper.questions.map((q) => q.topic).filter(Boolean))].slice(0, 6),
  at: paper.at,
  reports: paper.reports ?? 0,
  hidden: Boolean(paper.hidden),
  ...(paper.practice && { practice: true }),
})

// What students see of a summary (no moderation fields).
const publicSummary = (s) => ({
  id: s.id,
  title: s.title,
  course: s.course,
  university: s.university,
  year: s.year,
  count: s.count,
  topics: s.topics,
  at: s.at,
  ...(s.practice && { practice: true }),
})

const byNewest = (a, b) => b.at - a.at
const sameUni = (a, b) => a.toLowerCase().replace(/[^a-z]/g, '') === b.toLowerCase().replace(/[^a-z]/g, '')

export async function listPapers(store, { course, university } = {}) {
  const all = Object.values(await store.hgetall(INDEX)).filter((s) => s && !s.hidden)
  if (!course) {
    const counts = new Map()
    const real = new Map() // past papers only, not practice
    for (const s of all) {
      counts.set(s.course, (counts.get(s.course) ?? 0) + 1)
      if (!s.practice) real.set(s.course, (real.get(s.course) ?? 0) + 1)
    }
    const courses = [...counts]
      .map(([c, count]) => ({ course: c, count, real: real.get(c) ?? 0 }))
      .sort((a, b) => b.real - a.real || b.count - a.count || a.course.localeCompare(b.course))
    const universities = [...new Set(all.filter((s) => !s.practice).map((s) => s.university))].sort()
    const wanted = Object.values(await store.hgetall(ASKS))
      .filter((a) => a && !real.has(a.course))
      .sort((a, b) => b.count - a.count || b.last - a.last)
      .slice(0, WANTED_LIMIT)
      .map((a) => ({ course: a.course, count: a.count }))
    return { papers: all.sort(byNewest).slice(0, LIST_LIMIT).map(publicSummary), courses, universities, wanted }
  }
  const wanted = cleanCourse(course)
  const papers = all
    .filter((s) => s.course === wanted || s.course.replace(' ', '') === wanted.replace(' ', ''))
    .filter((s) => !university || s.practice || sameUni(s.university, university))
    .sort((a, b) => Boolean(a.practice) - Boolean(b.practice) || (b.year || '').localeCompare(a.year || '') || byNewest(a, b))
  const ask = await store.hget(ASKS, wanted)
  return { papers: papers.map(publicSummary), asked: ask?.count ?? 0 }
}

export async function getPaper(store, id) {
  const paper = await store.getJson(paperKey(id))
  if (!paper || paper.hidden) return null
  return {
    id: paper.id,
    title: paper.title,
    course: paper.course,
    university: paper.university,
    year: paper.year,
    at: paper.at,
    questions: paper.questions,
    ...(paper.practice && { practice: true }),
  }
}

// `practice` is for admins only (handleBank checks): no daily limit.
export async function sharePaper(store, user, input, now = Date.now(), { practice = false } = {}) {
  const { paper, error } = validatePaper(input, { practice })
  if (error) return { status: 400, error }
  const print = fingerprint(paper)
  const existing = await store.getJson(printKey(print))
  if (existing && (await store.getJson(paperKey(existing)))) return { status: 200, id: existing, existing: true }
  const day = new Date(now).toISOString().slice(0, 10)
  const shared = practice ? 0 : await store.add(sharesKey(user.id, day), 1, DAY)
  if (shared > SHARES_PER_DAY) return { status: 429, error: `You can share up to ${SHARES_PER_DAY} papers a day. Try again tomorrow.` }
  const id = randomBytes(6).toString('hex')
  const full = { ...paper, id, at: now, by: user.id, print, reports: 0, hidden: false }
  await store.setJson(paperKey(id), full)
  await store.setJson(printKey(print), id)
  await store.hset(INDEX, id, summaryOf(full))
  return { status: 200, id, existing: false, paper: full }
}

export async function reportPaper(store, user, id, reason) {
  const paper = await store.getJson(paperKey(id))
  if (!paper) return { status: 404, error: 'That paper isn’t in the bank.' }
  if (!REPORT_REASONS.includes(reason)) return { status: 400, error: 'Choose what’s wrong.' }
  // One report per student per paper.
  const fresh = await store.claim(`${reportsKey(id)}:${user.id}`, 365 * DAY)
  if (!fresh) return { status: 200, ok: true }
  await store.addMember(reportsKey(id), `${reason}:${user.id}`)
  const reports = (paper.reports ?? 0) + 1
  const next = { ...paper, reports, hidden: paper.hidden || (reports >= REPORTS_TO_HIDE && !paper.reviewed) }
  await store.setJson(paperKey(id), next)
  await store.hset(INDEX, id, summaryOf(next))
  return { status: 200, ok: true }
}

// A student asks for a course's papers. `who` is their account id, or a
// hashed IP address when signed out; each counts once per course.
export async function askForPaper(store, who, input, now = Date.now(), watcher = null) {
  const course = cleanCourse(clean(input?.course, 80))
  if (course.length < 3) return { status: 400, error: 'Add the course code, e.g. EEE 207.' }
  const university = clean(input?.university, 80).replace(/\s+/g, ' ')
  const current = await store.hget(ASKS, course)
  if (watcher?.email) await store.hset(watchKey(course), who, { email: watcher.email, name: watcher.name ?? '', at: now })
  if (!(await store.claim(askedKey(who, course), ASK_MEMORY))) return { status: 200, asked: current?.count ?? 1, already: true }
  const day = new Date(now).toISOString().slice(0, 10)
  if ((await store.add(askDayKey(who, day), 1, DAY)) > ASKS_PER_DAY) {
    await store.unclaim(askedKey(who, course))
    return { status: 429, error: 'You’ve asked for a lot of papers today. Try again tomorrow.' }
  }
  const unis = { ...current?.unis }
  if (university) unis[university] = (unis[university] ?? 0) + 1
  const next = { course, count: (current?.count ?? 0) + 1, unis, first: current?.first ?? now, last: now }
  await store.hset(ASKS, course, next)
  return { status: 200, asked: next.count }
}

// The email to a student who asked for a course, once a paper for it is shared.
export function arrivalEmail({ name, course, university, url }) {
  const first = (name ?? '').trim().split(/\s+/)[0]
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  const where = university ? ` from ${university}` : ''
  const subject = `${course} past questions are in the bank`
  const text = [
    `Hi${first ? ` ${first}` : ''},`,
    '',
    `You asked for ${course} on StudyPack. A student just shared a solved ${course} paper${where}, step by step.`,
    '',
    `Open it: ${url}`,
    '',
    'You’re getting this one email because you tapped “Ask for this paper”. We won’t email you about this course again.',
  ].join('\n')
  const html = `<!doctype html><html><body style="margin:0;background:#f5f5f4;font-family:Segoe UI,Helvetica,Arial,sans-serif;color:#1c1917">
<div style="max-width:520px;margin:0 auto;padding:24px 16px">
  <p style="margin:0 0 16px;font-weight:800;font-size:18px;color:#7440df">StudyPack</p>
  <div style="background:#fff;border-radius:16px;padding:24px;border:1px solid #e7e5e4">
    <p style="margin:0 0 12px;font-size:16px">Hi${first ? ` ${esc(first)}` : ''},</p>
    <p style="margin:0 0 8px;font-size:16px">You asked for <strong>${esc(course)}</strong>. A student just shared a solved ${esc(course)} paper${esc(where)}, worked step by step.</p>
    <p style="margin:20px 0 0"><a href="${esc(url)}" style="display:inline-block;background:#7440df;color:#fff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:12px">Open the paper</a></p>
  </div>
  <p style="margin:16px 4px 0;font-size:12px;color:#78716c">You’re getting this one email because you tapped “Ask for this paper”. We won’t email you about ${esc(course)} again.</p>
</div></body></html>`
  return { subject, text, html }
}

// Emails everyone waiting for this paper's course (not the sharer), then
// forgets them. Returns how many were emailed.
export async function notifyWaiting(store, paper, { send, siteUrl }) {
  const waiting = Object.entries(await store.hgetall(watchKey(paper.course))).filter(([who, w]) => who !== paper.by && w?.email)
  await store.del(watchKey(paper.course))
  const url = `${siteUrl}/?paper=${paper.id}&ref=paper-asked`
  const results = await Promise.allSettled(
    waiting.slice(0, MAX_EMAILS).map(([, w]) => send({ to: w.email, ...arrivalEmail({ name: w.name, course: paper.course, university: paper.university, url }) })),
  )
  for (const r of results) if (r.status === 'rejected') console.error('[bank] Arrival email failed:', r.reason?.message)
  return results.filter((r) => r.status === 'fulfilled').length
}

// Admins: the most-asked courses, with how many papers each has now.
export async function mostAsked(store, limit = 30) {
  const [asks, index] = await Promise.all([store.hgetall(ASKS), store.hgetall(INDEX)])
  const have = new Map()
  for (const s of Object.values(index)) if (s && !s.hidden && !s.practice) have.set(s.course, (have.get(s.course) ?? 0) + 1)
  return Object.values(asks)
    .filter(Boolean)
    .sort((a, b) => b.count - a.count || b.last - a.last)
    .slice(0, limit)
    .map((a) => ({
      course: a.course,
      count: a.count,
      last: a.last,
      papers: have.get(a.course) ?? 0,
      universities: Object.entries(a.unis ?? {})
        .sort((x, y) => y[1] - x[1])
        .slice(0, 3)
        .map(([name, n]) => ({ name, count: n })),
    }))
}

// Admins: papers with reports or hidden, newest first, with the reasons.
export async function moderationList(store) {
  const all = Object.values(await store.hgetall(INDEX)).filter((s) => s && (s.reports > 0 || s.hidden))
  const papers = await Promise.all(
    all.sort(byNewest).map(async (s) => {
      const reasons = {}
      for (const r of await store.members(reportsKey(s.id))) {
        const reason = String(r).split(':')[0]
        reasons[reason] = (reasons[reason] ?? 0) + 1
      }
      return { ...s, reasons }
    }),
  )
  const total = Object.keys(await store.hgetall(INDEX)).length
  return { papers, total, asks: await mostAsked(store) }
}

// Hiding takes a paper out of the bank; showing it again marks it reviewed,
// so more reports don't hide it again on their own.
export async function setHidden(store, id, hidden) {
  const paper = await store.getJson(paperKey(id))
  if (!paper) return { status: 404, error: 'That paper isn’t in the bank.' }
  const next = { ...paper, hidden, reviewed: !hidden || paper.reviewed }
  await store.setJson(paperKey(id), next)
  await store.hset(INDEX, id, summaryOf(next))
  return { status: 200, ok: true }
}

export async function handleBank(req, res, params, body, { store, getUser, env = process.env, sendEmail }) {
  const send = sendEmail ?? ((message) => defaultSendEmail(message, { env }))
  if (!store) return sendJson(res, 503, { error: 'The past-paper bank isn’t available right now.' })
  try {
    if (req.method === 'GET' && params.has('admin')) {
      const user = await getUser(req)
      if (!isAdmin(user, env)) return sendJson(res, 403, { error: 'Only StudyPack’s admins can see this.' })
      return sendJson(res, 200, await moderationList(store))
    }
    if (req.method === 'GET') {
      const id = params.get('id')
      if (id !== null) {
        if (!ID.test(id)) return sendJson(res, 400, { error: 'Invalid paper id.' })
        const paper = await getPaper(store, id)
        return paper ? sendJson(res, 200, { paper }) : sendJson(res, 404, { error: 'That paper isn’t in the bank any more.' })
      }
      return sendJson(res, 200, await listPapers(store, { course: params.get('course') ?? '', university: params.get('university') ?? '' }))
    }
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' })
    const user = await getUser(req)
    if (params.has('ask')) {
      const who = user?.id ?? `ip${createHash('sha256').update(`${env.IP_HASH_SALT ?? ''}:${clientIp(req)}`).digest('hex').slice(0, 24)}`
      const watcher = user?.email && emailProvider(env) ? user : null
      const { status, ...rest } = await askForPaper(store, who, body, Date.now(), watcher)
      return sendJson(res, status, status === 200 ? { ...rest, emailed: Boolean(watcher) } : rest)
    }
    if (!user) return sendJson(res, 401, { error: 'Sign in to share or report a paper.' })
    const target = params.get('report') ?? params.get('hide') ?? params.get('show')
    if (target !== null && !ID.test(target)) return sendJson(res, 400, { error: 'Invalid paper id.' })
    let result
    if (params.has('report')) result = await reportPaper(store, user, target, body?.reason)
    else if (params.has('hide') || params.has('show')) {
      if (!isAdmin(user, env)) return sendJson(res, 403, { error: 'Only StudyPack’s admins can do this.' })
      result = await setHidden(store, target, params.has('hide'))
    } else if (params.has('practice')) {
      if (!isAdmin(user, env)) return sendJson(res, 403, { error: 'Only StudyPack’s admins can add practice papers.' })
      result = await sharePaper(store, user, body?.paper, Date.now(), { practice: true })
      delete result.paper
    } else {
      result = await sharePaper(store, user, body?.paper)
      if (result.paper) {
        const siteUrl = (env.SITE_URL || 'https://studypack-generator.vercel.app').replace(/\/$/, '')
        await notifyWaiting(store, result.paper, { send, siteUrl }).catch((err) => console.error('[bank] Notify failed:', err.message))
        delete result.paper
      }
    }
    const { status, ...rest } = result
    return sendJson(res, status, rest)
  } catch (err) {
    console.error('[bank]', err.message)
    return sendJson(res, 503, { error: 'The past-paper bank isn’t available right now.' })
  }
}
