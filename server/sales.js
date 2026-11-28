// Sales, for StudyPack's admins (the Sales section of the admin page,
// src/components/ReferralStats.jsx, through GET /api/referrals?sales=1).
//
// Each applied payment is logged in the hash studypack:sales, by its
// reference: { reference, at, userId, email, plan, pass?, months, amountNaira,
// autoRenew, periodEnd, via }. Payments from before the log existed aren't
// in it, but their students still show under subscribers, which come from
// the subscription records themselves (server/subscriptions.js).
import { lagosDay } from '../src/lib/streak.js'
import { activeSubscription, getAutoRenew } from './subscriptions.js'

const SALES_KEY = 'studypack:sales'
const RECENT = 100

// Never gets in the way of the payment it records.
export async function logSale(store, sale) {
  try {
    await store.hset(SALES_KEY, sale.reference, sale)
  } catch (err) {
    console.error('[sales] Could not log a sale:', err.message)
  }
}

const month = (t) => lagosDay(t).slice(0, 7)

// { summary, subscribers, sales }.
export async function salesReport(store, now = Date.now()) {
  const sales = Object.values((await store.hgetall(SALES_KEY)) ?? {})
    .filter((s) => s && typeof s === 'object')
    .sort((a, b) => b.at - a.at)

  // Who each account is: the email on its latest sale, else the one Paystack
  // linked to it (studypack:email:<address> → account).
  const emails = new Map()
  for (const s of [...sales].reverse()) if (s.email) emails.set(s.userId, s.email)
  const missing = async () => {
    for (const key of await store.scan('studypack:email:*')) {
      const userId = await store.getJson(key)
      if (userId && !emails.has(userId)) emails.set(userId, key.slice('studypack:email:'.length))
    }
  }

  const subscribers = []
  for (const key of await store.scan('studypack:sub:*')) {
    const userId = key.slice('studypack:sub:'.length)
    const record = activeSubscription(await store.getJson(key), now)
    if (!record) continue
    const renew = await getAutoRenew(store, userId)
    subscribers.push({ userId, plan: record.plan, periodEnd: record.periodEnd, autoRenew: Boolean(renew?.active && renew.plan === record.plan) })
  }
  if (subscribers.some((s) => !emails.has(s.userId))) await missing()
  for (const s of subscribers) s.email = emails.get(s.userId) ?? null
  subscribers.sort((a, b) => a.periodEnd - b.periodEnd)

  const byPlan = {}
  for (const s of subscribers) byPlan[s.plan] = (byPlan[s.plan] ?? 0) + 1
  const thisMonth = sales.filter((s) => month(s.at) === month(now))
  const naira = (list) => list.reduce((n, s) => n + (s.amountNaira ?? 0), 0)
  // Ending within a week without auto-renew: worth a reminder.
  const endingSoon = subscribers.filter((s) => !s.autoRenew && s.periodEnd - now < 7 * 24 * 60 * 60 * 1000).length

  return {
    summary: {
      subscribers: subscribers.length,
      byPlan,
      endingSoon,
      monthNaira: naira(thisMonth),
      monthSales: thisMonth.length,
      loggedNaira: naira(sales),
      loggedSales: sales.length,
      since: sales.at(-1)?.at ?? null,
    },
    subscribers,
    sales: sales.slice(0, RECENT),
  }
}
