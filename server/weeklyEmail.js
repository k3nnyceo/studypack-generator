// The weekly progress email: on Sunday evenings (Lagos), students who turned
// it on (src/lib/weeklyEmail.js, the Today screen) get their week from their
// synced progress (src/lib/progressSync.js): focus time, flashcards reviewed,
// quiz answers, streak and level, exams coming up and cards due. Sent with
// the daily run (server/library.js, ?cron=daily), through the same email
// provider as sign-in codes (server/email.js). Each email has a one-click
// unsubscribe link, signed so it only works for that student.
import { createHmac, timingSafeEqual } from 'node:crypto'
import { daysUntil, examLabel, upcomingExams } from '../src/lib/examPlan.js'
import { levelFor } from '../src/lib/focus.js'
import { totalCounters } from '../src/lib/progressMerge.js'
import { lagosDay } from '../src/lib/streak.js'
import { emailProvider, sendEmail } from './email.js'
import { isDeployed } from './usageLimits.js'

const DAY = 24 * 60 * 60 * 1000
const EXAM_DAYS = 30
const SEND_BATCH = 10

export const isSunday = (now = Date.now()) => new Date(now + 60 * 60 * 1000).getUTCDay() === 0

// The week ending today, or null when there's nothing to tell (no studying
// and no exams coming).
export function weeklySummary({ progress, fingerprints, now = Date.now() }) {
  if (!progress) return null
  const today = lagosDay(now)
  const week = new Set(Array.from({ length: 7 }, (_, i) => lagosDay(now - i * DAY)))
  const weekStart = now - 7 * DAY

  const counters = totalCounters(progress.devices)
  let minutes = 0
  let daysActive = 0
  for (const [day, m] of Object.entries(counters.days)) {
    if (!week.has(day) || !(m > 0)) continue
    minutes += m
    daysActive++
  }
  let cardsReviewed = 0
  let due = 0
  for (const [pack, cards] of Object.entries(progress.cards ?? {})) {
    if (fingerprints && !fingerprints.has(pack)) continue
    for (const card of Object.values(cards ?? {})) {
      if (card?.at >= weekStart) cardsReviewed++
      if (card?.box === 0 || card?.due <= now) due++
    }
  }
  let answered = 0
  let right = 0
  for (const answers of Object.values(progress.results ?? {})) {
    for (const a of Object.values(answers ?? {})) {
      if (!(a?.at >= weekStart)) continue
      answered++
      if (a.last) right++
    }
  }
  const s = progress.streak
  const streak = s && (s.last === today || daysUntil(today, s.last) === 1) ? s.count : 0
  const exams = upcomingExams(progress.plan?.exams ?? [], today)
    .filter((e) => e.daysLeft <= EXAM_DAYS)
    .slice(0, 4)
    .map((e) => ({ label: examLabel(e.course), daysLeft: e.daysLeft }))

  if (!minutes && !cardsReviewed && !answered && !exams.length) return null
  return { minutes, daysActive, cardsReviewed, answered, right, streak, level: levelFor(counters.xp).level, due, exams }
}

const duration = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`)
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
const when = (d) => (d === 0 ? 'today' : d === 1 ? 'tomorrow' : `in ${d} days`)
const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

// { subject, text, html }.
export function weeklyEmail(summary, { name, siteUrl, unsubscribeUrl }) {
  const first = (name ?? '').trim().split(/\s+/)[0]
  const lines = []
  if (summary.minutes) lines.push(`${duration(summary.minutes)} of focused study, on ${plural(summary.daysActive, 'day')}`)
  if (summary.cardsReviewed) lines.push(`${plural(summary.cardsReviewed, 'flashcard')} reviewed`)
  if (summary.answered) lines.push(`${plural(summary.answered, 'quiz question')} answered, ${Math.round((summary.right / summary.answered) * 100)}% right`)
  if (summary.streak > 1) lines.push(`A ${summary.streak}-day streak`)
  lines.push(`Level ${summary.level}`)
  const studied = summary.minutes || summary.cardsReviewed || summary.answered
  const next = summary.exams[0]
  const subject = studied
    ? summary.minutes
      ? `Your week on StudyPack: ${duration(summary.minutes)} studied`
      : 'Your week on StudyPack'
    : `${next.label} is ${when(next.daysLeft)}: time to start`
  const exams = summary.exams.map((e) => `${e.label} ${when(e.daysLeft)}`)
  const dueLine = summary.due ? `You have ${plural(summary.due, 'flashcard')} due for review.` : ''
  const open = `${siteUrl}/#/today`

  const text = [
    `Hi${first ? ` ${first}` : ''},`,
    '',
    studied ? 'Here’s your week on StudyPack:' : 'You didn’t study on StudyPack this week, but your exams are getting close.',
    ...(studied ? lines.map((l) => `- ${l}`) : []),
    '',
    ...(exams.length ? [`Coming up: ${exams.join(', ')}.`] : []),
    ...(dueLine ? [dueLine] : []),
    '',
    `Open today’s plan: ${open}`,
    '',
    `You’re getting this because you turned on weekly emails in StudyPack. Stop them: ${unsubscribeUrl}`,
  ].join('\n')

  const row = (l) => `<li style="margin:6px 0">${escape(l)}</li>`
  const html = `<!doctype html><html><body style="margin:0;background:#f5f5f4;font-family:Segoe UI,Helvetica,Arial,sans-serif;color:#1c1917">
<div style="max-width:520px;margin:0 auto;padding:24px 16px">
  <p style="margin:0 0 16px;font-weight:800;font-size:18px;color:#7440df">StudyPack</p>
  <div style="background:#fff;border-radius:16px;padding:24px;border:1px solid #e7e5e4">
    <p style="margin:0 0 12px;font-size:16px">Hi${first ? ` ${escape(first)}` : ''},</p>
    <p style="margin:0 0 8px;font-size:16px">${studied ? 'Here’s your week on StudyPack:' : 'You didn’t study on StudyPack this week, but your exams are getting close.'}</p>
    ${studied ? `<ul style="margin:0 0 16px;padding-left:20px;font-size:15px;line-height:1.5">${lines.map(row).join('')}</ul>` : ''}
    ${exams.length ? `<p style="margin:0 0 8px;font-size:15px"><strong>Coming up:</strong> ${escape(exams.join(', '))}.</p>` : ''}
    ${dueLine ? `<p style="margin:0 0 8px;font-size:15px">${escape(dueLine)}</p>` : ''}
    <p style="margin:20px 0 0"><a href="${escape(open)}" style="display:inline-block;background:#7440df;color:#fff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:12px">Open today’s plan</a></p>
  </div>
  <p style="margin:16px 4px 0;font-size:12px;color:#78716c">You’re getting this because you turned on weekly emails in StudyPack. <a href="${escape(unsubscribeUrl)}" style="color:#78716c">Stop these emails</a>.</p>
</div></body></html>`
  return { subject, text, html }
}

// A signature for a student's unsubscribe link.
const secret = (env) => env.SESSION_SECRET || (isDeployed(env) ? '' : 'studypack-local-dev-only')
export function unsubscribeSignature(userId, env = process.env) {
  return createHmac('sha256', `${secret(env)}:weekly`).update(userId).digest('base64url').slice(0, 22)
}
export function checkUnsubscribe(userId, signature, env = process.env) {
  if (!secret(env) || typeof userId !== 'string' || typeof signature !== 'string') return false
  const expected = Buffer.from(unsubscribeSignature(userId, env))
  const given = Buffer.from(signature)
  return expected.length === given.length && timingSafeEqual(expected, given)
}

// Sunday's run. Returns { students, sent }.
export async function sendWeeklyEmails({ store, env = process.env, now = Date.now(), send = (message) => sendEmail(message, { env }) }) {
  if (!emailProvider(env)) return { students: 0, sent: 0 }
  const siteUrl = (env.SITE_URL || 'https://studypack-generator.vercel.app').replace(/\/$/, '')
  const users = await store.weeklyUsers()
  let sent = 0
  for (let i = 0; i < users.length; i += SEND_BATCH) {
    await Promise.all(
      users.slice(i, i + SEND_BATCH).map(async (user) => {
        try {
          const who = await store.getWeekly(user)
          if (!who?.email) return
          const [progress, entries] = await Promise.all([store.getProgress(user), store.list(user)])
          const summary = weeklySummary({ progress, fingerprints: new Set(entries.map((e) => e.fingerprint)), now })
          if (!summary || !(await store.markReminded(user, `weekly:${lagosDay(now)}`))) return
          const unsubscribeUrl = `${siteUrl}/api/library?weekly=stop&u=${encodeURIComponent(user)}&s=${unsubscribeSignature(user, env)}`
          await send({ to: who.email, ...weeklyEmail(summary, { name: who.name, siteUrl, unsubscribeUrl }) })
          sent++
        } catch (err) {
          console.error('[weekly] Student failed:', err.message)
        }
      }),
    )
  }
  return { students: users.length, sent }
}
