// Day-by-day numbers for the admin Stats page: visitors (each browser once a
// day, src/lib/referral.js countVisit), sign-ups, study packs made,
// past-question solves and payments, per day in Lagos time. Each is a counter
// per day (studypack:daily:<YYYY-MM-DD>:<name>) that expires after KEEP_DAYS.
// Read through GET /api/referrals?daily=1 (server/referrals.js), to save a
// function.
import { lagosDay } from '../src/lib/streak.js'

export const DAILY = ['visits', 'newVisitors', 'signups', 'packs', 'solves', 'payments', 'naira']
const KEEP_DAYS = 120
const DAY_MS = 24 * 60 * 60 * 1000
const key = (day, name) => `studypack:daily:${day}:${name}`

// Never fails the request it's counting: a missed count beats a lost sale.
export async function countDaily(store, name, amount = 1, now = Date.now()) {
  if (!store || !amount) return
  try {
    await store.add(key(lagosDay(now), name), Math.round(amount), KEEP_DAYS * 24 * 60 * 60)
  } catch (err) {
    console.error(`[daily] Could not count ${name}:`, err.message)
  }
}

// The last `days` days, newest first, and their totals.
export async function dailyReport(store, days = 14, now = Date.now()) {
  const rows = await Promise.all(
    Array.from({ length: days }, async (_, i) => {
      const day = lagosDay(now - i * DAY_MS)
      const values = await Promise.all(DAILY.map((name) => store.get(key(day, name))))
      return { day, ...Object.fromEntries(DAILY.map((name, j) => [name, Number(values[j]) || 0])) }
    }),
  )
  const totals = Object.fromEntries(DAILY.map((name) => [name, rows.reduce((sum, r) => sum + r[name], 0)]))
  return { days: rows, totals }
}
