import assert from 'node:assert/strict'
import test from 'node:test'
import { applyFeel, doneBy, readFeel, writeFeel } from './feel.js'

test('done by: the Lagos clock time, later by the given length', () => {
  const noon = Date.parse('2026-12-12T11:00:00Z') // 12:00 in Lagos (UTC+1)
  assert.equal(doneBy(25 * 60_000, noon), '12:25 PM')
  assert.equal(doneBy(70 * 60_000, Date.parse('2026-12-12T22:30:00Z')), '12:40 AM')
  assert.equal(doneBy(-5, noon), '12:00 PM', 'never in the past')
})

const memory = () => {
  const m = new Map()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }
}
const root = () => {
  const attrs = new Set()
  return { attrs, setAttribute: (k) => attrs.add(k), removeAttribute: (k) => attrs.delete(k) }
}

test('feel settings: both on until turned off, and kept on the device', () => {
  const storage = memory()
  assert.deepEqual(readFeel(storage), { buzz: true, motion: true })
  writeFeel({ buzz: false, motion: true }, storage)
  assert.deepEqual(readFeel(storage), { buzz: false, motion: true })
  storage.setItem('studypack.feel.v1', 'not json')
  assert.deepEqual(readFeel(storage), { buzz: true, motion: true })
})

test('feel settings: animations off marks the page calm', () => {
  const el = root()
  applyFeel({ buzz: true, motion: false }, el)
  assert.ok(el.attrs.has('data-calm'))
  applyFeel({ buzz: true, motion: true }, el)
  assert.ok(!el.attrs.has('data-calm'))
})
