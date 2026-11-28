// Run with: npm test
// The admins' sales report (server/sales.js): sales logged as payments are
// applied, subscribers found from their subscription records, admins only.
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { test } from 'node:test'
import { handlePaystackWebhook } from './billing.js'
import { plansFromEnv } from './plans.js'
import { handleReferralRequest } from './referrals.js'
import { salesReport } from './sales.js'
import { saveSubscription, setAutoRenew } from './subscriptions.js'
import { memoryStore } from './usageLimits.js'

const env = { PAYSTACK_SECRET_KEY: 'sk_test_x', ADMIN_EMAILS: 'boss@example.com' }
const plans = plansFromEnv(env)
const DAY = 24 * 60 * 60 * 1000

async function pay(store, reference, { userId, email, plan = 'plus' }) {
  const api = async (path) => {
    if (path.startsWith('/transaction/verify/')) {
      return { status: 'success', currency: 'NGN', amount: plans[plan].price * 100, metadata: { userId, plan }, customer: { email } }
    }
    throw new Error(`unexpected ${path}`)
  }
  const raw = JSON.stringify({ event: 'charge.success', data: { reference } })
  const res = { writeHead() {}, setHeader() {}, end() {} }
  const signature = createHmac('sha512', env.PAYSTACK_SECRET_KEY).update(raw).digest('hex')
  await handlePaystackWebhook({ headers: { 'x-paystack-signature': signature } }, res, raw, { store, env, api })
}

test('payments are logged once each, with this month’s takings and who is subscribed', async () => {
  const store = memoryStore()
  await pay(store, 'ref_1', { userId: 'u-ada', email: 'ada@example.com', plan: 'plus' })
  await pay(store, 'ref_1', { userId: 'u-ada', email: 'ada@example.com', plan: 'plus' })
  await pay(store, 'ref_2', { userId: 'u-bola', email: 'bola@example.com', plan: 'pro' })
  // A subscriber from before the log, found through Paystack's email link.
  await saveSubscription(store, 'u-old', { plan: 'pro', periodStart: Date.now() - DAY, periodEnd: Date.now() + 3 * DAY, reference: 'old' })
  await store.setJson('studypack:email:chidi@example.com', 'u-old')
  await setAutoRenew(store, 'u-bola', { active: true, plan: 'pro', subscriptionCode: 'S', emailToken: 't' })

  const report = await salesReport(store)
  assert.equal(report.sales.length, 2, 'a repeated webhook is logged once')
  assert.equal(report.summary.monthNaira, plans.plus.price + plans.pro.price)
  assert.deepEqual(report.summary.byPlan, { plus: 1, pro: 2 })
  assert.equal(report.subscribers[0].email, 'chidi@example.com', 'soonest to end first')
  assert.equal(report.summary.endingSoon, 1, 'Chidi ends within a week without auto-renew')
  assert.equal(report.subscribers.find((s) => s.userId === 'u-bola').autoRenew, true)
  assert.equal(report.sales[0].email, 'bola@example.com')
})

test('only admins see sales', async () => {
  const store = memoryStore()
  const call = async (user) => {
    const res = {
      writeHead(status) {
        this.status = status
      },
      end(text) {
        this.body = JSON.parse(text)
      },
    }
    await handleReferralRequest({ method: 'GET', url: '/api/referrals?sales=1', headers: {} }, res, null, { store, env, getUser: async () => user })
    return res
  }
  assert.equal((await call({ id: 'u1', email: 'student@example.com' })).status, 403)
  const ok = await call({ id: 'u2', email: 'boss@example.com' })
  assert.equal(ok.status, 200)
  assert.deepEqual(ok.body.sales, [])
})
