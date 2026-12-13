import assert from 'node:assert/strict'
import { test } from 'node:test'
import { countDaily, dailyReport } from './daily.js'
import { memoryStore } from './usageLimits.js'

const noon = (day) => Date.parse(`${day}T11:00:00Z`) // 12:00 in Lagos

test('counts per Lagos day and reports newest first with totals', async () => {
  const store = memoryStore()
  await countDaily(store, 'signups', 1, noon('2026-12-10'))
  await countDaily(store, 'signups', 1, noon('2026-12-12'))
  await countDaily(store, 'packs', 1, noon('2026-12-12'))
  await countDaily(store, 'naira', 3000, noon('2026-12-12'))
  // 23:30 UTC on the 12th is already the 13th in Lagos.
  await countDaily(store, 'signups', 1, Date.parse('2026-12-12T23:30:00Z'))

  const { days, totals } = await dailyReport(store, 4, noon('2026-12-13'))
  assert.deepEqual(
    days.map((d) => d.day),
    ['2026-12-13', '2026-12-12', '2026-12-11', '2026-12-10'],
  )
  assert.equal(days[0].signups, 1)
  assert.deepEqual(days[1], { day: '2026-12-12', visits: 0, newVisitors: 0, signups: 1, packs: 1, solves: 0, payments: 0, naira: 3000 })
  assert.equal(days[2].signups, 0)
  assert.deepEqual(totals, { visits: 0, newVisitors: 0, signups: 3, packs: 1, solves: 0, payments: 0, naira: 3000 })
})

test('a broken store never throws from countDaily', async () => {
  const broken = { add: async () => { throw new Error('down') } }
  await countDaily(broken, 'packs')
  await countDaily(null, 'packs')
})

test('visits through /api/referrals count per day, new ones separately', async () => {
  const { handleReferralRequest } = await import('./referrals.js')
  const store = memoryStore()
  const res = () => ({ statusCode: 0, setHeader() {}, end() {}, writeHead(code) { this.statusCode = code } })
  await handleReferralRequest({ method: 'POST', url: '/api/referrals' }, res(), { action: 'visit', new: true }, { store })
  await handleReferralRequest({ method: 'POST', url: '/api/referrals' }, res(), { action: 'visit', new: false }, { store })
  const { days } = await dailyReport(store, 1)
  assert.equal(days[0].visits, 2)
  assert.equal(days[0].newVisitors, 1)
})

test('visitToCount: once a day, new only the first time', async () => {
  const { visitToCount } = await import('../src/lib/referral.js')
  assert.deepEqual(visitToCount(null, '2026-12-13'), { isNew: true })
  assert.deepEqual(visitToCount('2026-12-12', '2026-12-13'), { isNew: false })
  assert.equal(visitToCount('2026-12-13', '2026-12-13'), null)
})

test('one address can only add so many visits a day; others still count', async () => {
  const { handleReferralRequest, VISITS_PER_ADDRESS } = await import('./referrals.js')
  const store = memoryStore()
  const res = () => ({ statusCode: 0, setHeader() {}, end() {}, writeHead(code) { this.statusCode = code } })
  const from = (ip) => ({ method: 'POST', url: '/api/referrals', headers: { 'x-forwarded-for': ip } })
  for (let i = 0; i < VISITS_PER_ADDRESS + 5; i++) await handleReferralRequest(from('1.2.3.4'), res(), { action: 'visit', new: true }, { store })
  await handleReferralRequest(from('1.2.3.4'), res(), { ref: 'x-ad1' }, { store })
  await handleReferralRequest(from('5.6.7.8'), res(), { action: 'visit', new: true }, { store })
  await handleReferralRequest(from('5.6.7.8'), res(), { ref: 'x-ad1' }, { store })
  const { days } = await dailyReport(store, 1)
  assert.equal(days[0].visits, VISITS_PER_ADDRESS + 1)
  assert.equal(await store.get('studypack:ref:x-ad1:visits'), 1)
})
