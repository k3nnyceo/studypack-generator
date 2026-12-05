// The past-paper bank: solved past papers that students chose to share, by
// course and university, so the next class can find them. Served through
// /api/library?bank=1 (server/library.js), to stay within Vercel's function
// limit.
//
//   GET  ?bank=1                     { papers: [summary], courses: [{ course, count }] }
//                                    the newest papers and every course with any
//   GET  ?bank=1&course=EEE 207      { papers: [summary] } that course's papers
//   GET  ?bank=1&id=<id>             { paper } one paper, with its questions
//   POST ?bank=1 { paper }           share a solved paper (signed in) -> { id, existing }
//   POST ?bank=1&report=<id> { reason }    report a problem (signed in)
//   GET  ?bank=1&admin=1             reported and hidden papers (admins)
//   POST ?bank=1&hide=<id> / &show=<id>    hide or bring back a paper (admins)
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
// per account.
import { createHash, randomBytes } from 'node:crypto'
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

export const MAX_QUESTIONS = 40
export const SHARES_PER_DAY = 10
export const REPORTS_TO_HIDE = 3
const LIST_LIMIT = 60
const MAX_TEXT = 6000
const MAX_STEPS = 30
const ID = /^[a-z0-9]{6,24}$/
const DAY = 24 * 60 * 60
export const REPORT_REASONS = ['wrong', 'unreadable', 'not-a-paper', 'personal']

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
export function validatePaper(input) {
  if (!input || typeof input !== 'object') return { error: 'Missing paper.' }
  const course = cleanCourse(clean(input.course, 80))
  const university = clean(input.university, 80).replace(/\s+/g, ' ')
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
      title: clean(input.title, 140) || `${course} past questions`,
      course,
      university,
      year: cleanYear(input.year),
      questions,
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
})

// What students see of a summary (no moderation fields).
const publicSummary = (s) => ({ id: s.id, title: s.title, course: s.course, university: s.university, year: s.year, count: s.count, topics: s.topics, at: s.at })

const byNewest = (a, b) => b.at - a.at
const sameUni = (a, b) => a.toLowerCase().replace(/[^a-z]/g, '') === b.toLowerCase().replace(/[^a-z]/g, '')

export async function listPapers(store, { course, university } = {}) {
  const all = Object.values(await store.hgetall(INDEX)).filter((s) => s && !s.hidden)
  if (!course) {
    const counts = new Map()
    for (const s of all) counts.set(s.course, (counts.get(s.course) ?? 0) + 1)
    const courses = [...counts].map(([c, count]) => ({ course: c, count })).sort((a, b) => b.count - a.count || a.course.localeCompare(b.course))
    const universities = [...new Set(all.map((s) => s.university))].sort()
    return { papers: all.sort(byNewest).slice(0, LIST_LIMIT).map(publicSummary), courses, universities }
  }
  const wanted = cleanCourse(course)
  const papers = all
    .filter((s) => s.course === wanted || s.course.replace(' ', '') === wanted.replace(' ', ''))
    .filter((s) => !university || sameUni(s.university, university))
    .sort((a, b) => (b.year || '').localeCompare(a.year || '') || byNewest(a, b))
  return { papers: papers.map(publicSummary) }
}

export async function getPaper(store, id) {
  const paper = await store.getJson(paperKey(id))
  if (!paper || paper.hidden) return null
  return { id: paper.id, title: paper.title, course: paper.course, university: paper.university, year: paper.year, at: paper.at, questions: paper.questions }
}

export async function sharePaper(store, user, input, now = Date.now()) {
  const { paper, error } = validatePaper(input)
  if (error) return { status: 400, error }
  const print = fingerprint(paper)
  const existing = await store.getJson(printKey(print))
  if (existing && (await store.getJson(paperKey(existing)))) return { status: 200, id: existing, existing: true }
  const day = new Date(now).toISOString().slice(0, 10)
  const shared = await store.add(sharesKey(user.id, day), 1, DAY)
  if (shared > SHARES_PER_DAY) return { status: 429, error: `You can share up to ${SHARES_PER_DAY} papers a day. Try again tomorrow.` }
  const id = randomBytes(6).toString('hex')
  const full = { ...paper, id, at: now, by: user.id, print, reports: 0, hidden: false }
  await store.setJson(paperKey(id), full)
  await store.setJson(printKey(print), id)
  await store.hset(INDEX, id, summaryOf(full))
  return { status: 200, id, existing: false }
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
  return { papers, total }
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

export async function handleBank(req, res, params, body, { store, getUser, env = process.env }) {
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
    if (!user) return sendJson(res, 401, { error: 'Sign in to share or report a paper.' })
    const target = params.get('report') ?? params.get('hide') ?? params.get('show')
    if (target !== null && !ID.test(target)) return sendJson(res, 400, { error: 'Invalid paper id.' })
    let result
    if (params.has('report')) result = await reportPaper(store, user, target, body?.reason)
    else if (params.has('hide') || params.has('show')) {
      if (!isAdmin(user, env)) return sendJson(res, 403, { error: 'Only StudyPack’s admins can do this.' })
      result = await setHidden(store, target, params.has('hide'))
    } else result = await sharePaper(store, user, body?.paper)
    const { status, ...rest } = result
    return sendJson(res, status, rest)
  } catch (err) {
    console.error('[bank]', err.message)
    return sendJson(res, 503, { error: 'The past-paper bank isn’t available right now.' })
  }
}
