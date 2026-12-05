// Run with: npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mistakeQuestion } from './whyWrong.js'

const question = {
  question: 'Which error comes from the observer?',
  options: ['Parallax', 'Zero offset', 'Temperature drift', 'Random noise'],
  correctIndex: 0,
  sourcePages: [6, 7],
}

test('Neo is told the question, both answers and where it is in the notes', () => {
  const text = mistakeQuestion(question, { selected: 'Zero offset' }, { type: 'pdf', sections: [] })
  assert.match(text, /Question: Which error comes from the observer\?/)
  assert.match(text, /B\. Zero offset/)
  assert.match(text, /My answer: Zero offset\nCorrect answer: Parallax/)
  assert.match(text, /based on Pages 6–7 of my notes/)
  assert.match(text, /"Remember:"/)
})

test('without the lecture on this device, no pages are named', () => {
  const text = mistakeQuestion(question, { selected: 'Zero offset' }, null)
  assert.doesNotMatch(text, /based on/)
})
