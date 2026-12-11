// Run with: npm test
// The "Get started" checklist (src/lib/gettingStarted.js).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checklist, readStart, saveStart, SHOW_DAYS, steps } from './gettingStarted.js'

const memory = () => {
  const m = new Map()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }
}

test('it starts only for a new signed-in student', () => {
  assert.deepEqual(checklist(null, { signedIn: false }), { state: null, show: false })
  assert.equal(checklist(null, { signedIn: true, packs: 2 }).show, false)
  assert.equal(checklist(null, { signedIn: true, xp: 40 }).show, false)
  assert.deepEqual(checklist(null, { signedIn: true, now: 5 }), { state: { start: 5 }, show: true })
})

test('once started it stays until closed or two weeks pass', () => {
  const start = { start: 0 }
  assert.equal(checklist(start, { signedIn: true, packs: 3, xp: 10, now: 1000 }).show, true)
  assert.equal(checklist(start, { signedIn: false, now: 1000 }).show, false)
  assert.equal(checklist({ ...start, hidden: true }, { signedIn: true, now: 1000 }).show, false)
  assert.equal(checklist(start, { signedIn: true, now: SHOW_DAYS * 24 * 3600e3 }).show, false)
})

test('steps tick off from what the student has done', () => {
  assert.deepEqual(
    steps({ packs: 1, xp: 0, solve: true }).map((s) => s.done),
    [true, false, true, false],
  )
  const storage = memory()
  assert.equal(readStart(storage), null)
  saveStart({ start: 1, solve: true }, storage)
  assert.deepEqual(readStart(storage), { start: 1, solve: true })
})
