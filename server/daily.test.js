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
  assert.deepEqual(days[1], { day: '2026-12-12', signups: 1, packs: 1, solves: 0, payments: 0, naira: 3000 })
  assert.equal(days[2].signups, 0)
  assert.deepEqual(totals, { signups: 3, packs: 1, solves: 0, payments: 0, naira: 3000 })
})

test('a broken store never throws from countDaily', async () => {
  const broken = { add: async () => { throw new Error('down') } }
  await countDaily(broken, 'packs')
  await countDaily(null, 'packs')
})
