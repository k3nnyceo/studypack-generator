// Run with: npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { moduleScript, pickVoice, speakable, toLines } from './listen.js'

test('maths is read as words', () => {
  assert.equal(speakable('Ohm’s law: $V = IR$.'), 'Ohm’s law: V equals IR.')
  assert.equal(speakable('$\\frac{1}{2} m v^2$'), '1 over 2 m v squared')
  assert.equal(speakable('$x^{n}$'), 'x to the power n')
  assert.equal(speakable('$R_{eq} = R_1 + R_2$'), 'R sub eq equals R sub 1 + R sub 2')
  assert.equal(speakable('$\\sqrt{2} \\times \\pi$'), 'the square root of 2 times pi')
})

test('markdown, citations and abbreviations are cleaned up', () => {
  assert.equal(speakable('**Accuracy** is *closeness* [[Page 4]], e.g. a voltmeter.'), 'Accuracy is closeness , for example, a voltmeter.')
})

test('long text becomes short lines', () => {
  const long = `${'word '.repeat(70).trim()}, ${'more '.repeat(30).trim()}.`
  const lines = toLines(`Short one. Another short one. ${long}`)
  assert.equal(lines[0], 'Short one. Another short one.')
  assert.ok(lines.every((l) => l.length <= 220))
  assert.ok(lines.length >= 3)
})

test('a module is read in order, with worked examples step by step', () => {
  const script = moduleScript(
    {
      title: 'Errors',
      summary: 'Errors are differences.\n\nThere are three kinds.',
      keyPoints: ['Systematic errors repeat.'],
      definitions: [{ term: 'Accuracy', definition: 'Closeness to the true value.' }],
      workedExamples: [{ title: 'Percentage error', problem: 'A meter reads 98 V for 100 V.', steps: ['Error = -2 V.'], answer: '-2%' }],
    },
    2,
  )
  const text = script.map((l) => l.text)
  assert.deepEqual(text.slice(0, 2), ['Module 2. Errors.', 'Errors are differences.'])
  assert.ok(text.includes('Accuracy: Closeness to the true value.'))
  assert.ok(text.includes('Step 1. Error = -2 V.'))
  assert.equal(script.at(-1).text, 'The answer: -2%')
  assert.equal(script.at(-1).part, 'Example 1')
})

test('voices: Nigerian English on the device first', () => {
  const voices = [
    { name: 'US online', lang: 'en-US', localService: false },
    { name: 'GB local', lang: 'en-GB', localService: true },
    { name: 'NG local', lang: 'en-NG', localService: true },
    { name: 'FR', lang: 'fr-FR', localService: true },
  ]
  assert.equal(pickVoice(voices).name, 'NG local')
  assert.equal(pickVoice(voices.filter((v) => v.lang !== 'en-NG')).name, 'GB local')
})
