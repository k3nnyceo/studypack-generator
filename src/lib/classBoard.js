// Class leaderboards: the rules for a week's points, shared by the server
// (server/classes.js, which scores each member from their synced progress)
// and the device (src/components/ClassBoard.jsx, which explains them).
//
// A week runs Monday to Sunday, Lagos time. Points come from what progress
// sync already records (src/lib/progressMerge.js):
//   1 a focus minute (at most MAX_DAY_MINUTES a day, so a timer left running
//     doesn't win the week)
//   2 a quiz question answered (each question counts once a week: the newest
//     answer is all that's kept)
//   1 a flashcard reviewed (likewise once a week)
// When the class has a pack, quiz and flashcard points come only from it.
import { totalCounters } from './progressMerge.js'

const DAY = 24 * 60 * 60 * 1000
const LAGOS_OFFSET_MS = 60 * 60 * 1000
export const MAX_DAY_MINUTES = 240
export const POINTS = { minute: 1, answer: 2, card: 1 }
export const CLASS_ID = /^[a-z0-9]{8}$/
export const MAX_NAME = 30
export const MAX_CLASS_NAME = 50

const day = (t) => new Date(t).toISOString().slice(0, 10)

// The week holding `now` (or `weeksBack` weeks before it):
// { start, end, days: ['YYYY-MM-DD' × 7] }, start and end in ms.
export function weekRange(now = Date.now(), weeksBack = 0) {
  const local = now + LAGOS_OFFSET_MS
  const midnight = Math.floor(local / DAY) * DAY
  const monday = midnight - ((new Date(midnight).getUTCDay() + 6) % 7) * DAY - weeksBack * 7 * DAY
  return {
    start: monday - LAGOS_OFFSET_MS,
    end: monday + 7 * DAY - LAGOS_OFFSET_MS,
    days: Array.from({ length: 7 }, (_, i) => day(monday + i * DAY)),
  }
}

// { points, minutes, answered, cards } for one student's progress in a week.
export function scoreWeek(progress, week, fingerprint = null) {
  const out = { points: 0, minutes: 0, answered: 0, cards: 0 }
  if (!progress || typeof progress !== 'object') return out
  const { days } = totalCounters(progress.devices ?? {})
  for (const d of week.days) out.minutes += Math.min(MAX_DAY_MINUTES, Math.floor(days[d] ?? 0))
  const inWeek = (r) => Number.isFinite(r?.at) && r.at >= week.start && r.at < week.end
  const packs = (records) => Object.entries(records ?? {}).filter(([print]) => !fingerprint || print === fingerprint)
  for (const [, answers] of packs(progress.results)) for (const a of Object.values(answers ?? {})) if (inWeek(a)) out.answered++
  for (const [, cards] of packs(progress.cards)) for (const c of Object.values(cards ?? {})) if (inWeek(c)) out.cards++
  out.points = out.minutes * POINTS.minute + out.answered * POINTS.answer + out.cards * POINTS.card
  return out
}

// Rows sorted by points (then name), each with its place; equal points share one.
export function rank(rows) {
  const sorted = [...rows].sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
  let place = 0
  return sorted.map((row, i) => {
    if (i === 0 || row.points !== sorted[i - 1].points) place = i + 1
    return { ...row, place }
  })
}

// What a student is called on a board: a first name or nickname.
export function cleanName(value, max = MAX_NAME) {
  return String(value ?? '')
    // oxlint-disable-next-line no-control-regex -- strips control characters
    .replace(/[\u0000-\u001f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
}
