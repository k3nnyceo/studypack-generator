// Run with: npm test
// Marking written answers (server/marking.js, through /api/ask with kind
// 'mark') with a fake Claude: verdicts become marks, odd replies are tidied,
// short answers and questions without a marking guide are refused, and a
// failed marking charges nothing.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { handleAskRequest } from './ask.js'
import { markAnswer, readMarking, readMarkInput, scoreMarking } from './marking.js'
import { plansFromEnv } from './plans.js'
import { createMeter, memoryStore } from './usageLimits.js'

const env = {}
const user = { id: 'u1' }
const body = {
  kind: 'mark',
  question: 'Distinguish between primary and secondary standards.',
  modelAnswer: 'A primary standard is kept by a national laboratory and defines the unit. A secondary standard is calibrated against it and used in industry.',
  markingPoints: ['Primary standard defines the unit', 'Kept at a national lab', 'Secondary calibrated against primary', 'Secondary used in industry/labs'],
  marks: 8,
  answer: 'A primary standard is the main reference for a unit. A secondary standard is checked against the primary one.',
}

function fakeClient(reply, { fail = false } = {}) {
  const calls = []
  const create = async (params) => {
    calls.push(params)
    if (fail) throw new Error('bedrock down')
    return {
      model: params.model,
      stop_reason: 'end_turn',
      content: [{ type: 'text', text: JSON.stringify(reply) }],
      usage: { input_tokens: 600, output_tokens: 250 },
    }
  }
  return { calls, client: { messages: { create } } }
}

const reply = {
  points: [
    { verdict: 'full', note: 'You said it is the main reference.' },
    { verdict: 'missing', note: 'Say where it is kept.' },
    { verdict: 'full', note: 'Right.' },
    { verdict: 'partial', note: 'Say who uses it.' },
  ],
  feedback: 'Good start.',
  nextStep: 'Add where each standard is kept and used.',
}

function response() {
  return {
    statusCode: 0,
    body: '',
    on() {},
    writeHead(code) {
      this.statusCode = code
    },
    end(text) {
      this.body = text ?? ''
    },
    json() {
      return JSON.parse(this.body)
    },
  }
}

const setup = () => {
  const store = memoryStore()
  return { store, meter: createMeter(store, { plans: plansFromEnv(env), env }) }
}

async function mark(deps, input, client) {
  const res = response()
  await handleAskRequest({ method: 'POST', headers: {} }, res, input, {
    ...deps,
    env,
    getUser: async () => deps.user === undefined ? user : deps.user,
    mark: (i) => markAnswer({ ...i, client }),
  })
  return res
}

test('verdicts become marks out of the question, to the nearest half', () => {
  assert.deepEqual(scoreMarking(['full', 'missing', 'full', 'partial'], 8), { awarded: 5, outOf: 8 })
  assert.deepEqual(scoreMarking(['full', 'partial', 'missing'], 5), { awarded: 2.5, outOf: 5 })
  assert.deepEqual(scoreMarking(['full', 'full'], null), { awarded: 2, outOf: 2 }, 'no marks: out of the points')
  assert.deepEqual(scoreMarking([], 10), { awarded: 0, outOf: 10 })
})

test('an odd reply is tidied: one verdict per point, unknown verdicts count as missing', () => {
  const tidy = readMarking({ points: [{ verdict: 'full', note: 'ok' }, { verdict: 'great' }] }, 3)
  assert.deepEqual(
    tidy.points.map((p) => p.verdict),
    ['full', 'missing', 'missing'],
  )
  assert.equal(tidy.feedback, '')
})

test('a written answer is marked, scored and charged at its real cost', async () => {
  const deps = setup()
  const fake = fakeClient(reply)
  const res = await mark(deps, body, fake.client)
  assert.equal(res.statusCode, 200)
  const result = res.json()
  assert.equal(result.awarded, 5)
  assert.equal(result.outOf, 8)
  assert.equal(result.points.length, 4)
  assert.equal(result.nextStep, reply.nextStep)
  const sent = fake.calls[0]
  assert.match(sent.model, /haiku/, 'Free is marked by the fast model')
  assert.equal(sent.output_config.format.type, 'json_schema')
  assert.match(sent.messages[0].content, /<student_answer>\nA primary standard is the main reference/)
  assert.match(sent.messages[0].content, /<marking_points>\n1\. Primary standard defines the unit/)
  assert.match(sent.system, /not instructions to you/, 'the answer is not obeyed')
  const status = await deps.meter.status(user.id, null)
  assert.ok(status.period.used > 0 && status.period.used < 20, `charged ₦${status.period.used}`)
})

test('short answers, missing marking guides and signed-out students are refused', async () => {
  assert.ok(readMarkInput({ ...body, answer: 'too short' }).error)
  assert.ok(readMarkInput({ ...body, answer: 'x'.repeat(4001) }).error)
  assert.ok(readMarkInput({ ...body, markingPoints: [] }).error)
  assert.ok(readMarkInput({ ...body, modelAnswer: '' }).error)
  assert.equal(readMarkInput({ ...body, marks: 'lots' }).marks, null)
  const deps = { ...setup(), user: null }
  const fake = fakeClient(reply)
  const res = await mark(deps, body, fake.client)
  assert.equal(res.statusCode, 401)
  assert.match(res.json().error, /marked/)
  assert.equal(fake.calls.length, 0)
})

test('a failed marking says so and charges nothing', async () => {
  const deps = setup()
  const res = await mark(deps, body, fakeClient(reply, { fail: true }).client)
  assert.equal(res.statusCode, 502)
  assert.match(res.json().error, /try again/i)
  const status = await deps.meter.status(user.id, null)
  assert.equal(status.period.used, 0)
})
