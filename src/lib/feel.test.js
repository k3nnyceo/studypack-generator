import assert from 'node:assert/strict'
import test from 'node:test'
import { doneBy } from './feel.js'

test('done by: the Lagos clock time, later by the given length', () => {
  const noon = Date.parse('2026-12-12T11:00:00Z') // 12:00 in Lagos (UTC+1)
  assert.equal(doneBy(25 * 60_000, noon), '12:25 PM')
  assert.equal(doneBy(70 * 60_000, Date.parse('2026-12-12T22:30:00Z')), '12:40 AM')
  assert.equal(doneBy(-5, noon), '12:00 PM', 'never in the past')
})
