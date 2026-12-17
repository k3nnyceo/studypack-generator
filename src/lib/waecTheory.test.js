// Run with: npm test
// WAEC theory questions (src/lib/waecTheory.js): every one can be marked by
// Neo (server/marking.js) and shown on the Theory screen.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SUBJECTS } from './examPrep.js'
import { readMarkInput } from '../../server/marking.js'
import { theoryItems, WAEC_THEORY } from './waecTheory.js'

test('every WAEC theory question is complete and can be marked', () => {
  const seen = new Set()
  for (const [subject, questions] of Object.entries(WAEC_THEORY)) {
    assert.ok(subject in SUBJECTS, `${subject} is an Exam prep subject`)
    assert.ok(questions.length >= 4, `${subject} has at least 4 questions`)
    for (const q of questions) {
      assert.ok(!seen.has(q.question), `no repeated question: ${q.question}`)
      seen.add(q.question)
      assert.ok(q.topic && q.question.length > 20, q.question)
      assert.ok(Number.isInteger(q.marks) && q.marks >= 4 && q.marks <= 12, `${q.question}: marks`)
      assert.ok(q.markingPoints.length >= 4 && q.markingPoints.length <= 6, `${q.question}: 4 to 6 marking points`)
      assert.ok(q.modelAnswer.length >= 80, `${q.question}: a full model answer`)
      const input = readMarkInput({ ...q, answer: 'A student answer long enough to be marked.' })
      assert.equal(input.error, undefined, `${q.question}: accepted for marking`)
      assert.equal(input.points.length, q.markingPoints.length)
    }
  }
})

test('the Theory screen gets one module per subject and stable ids', () => {
  const items = theoryItems(SUBJECTS)
  const subjects = Object.keys(WAEC_THEORY)
  assert.equal(items.length, subjects.reduce((n, s) => n + WAEC_THEORY[s].length, 0))
  assert.equal(new Set(items.map((t) => t.id)).size, items.length)
  assert.equal(items[0].id, `waec-theory-${subjects[0]}-0`)
  assert.equal(items[0].moduleIndex, 0)
  assert.match(items[0].moduleTitle, new RegExp(`^${SUBJECTS[subjects[0]]} · `))
  assert.deepEqual(items[0].sourcePages, [])
})
