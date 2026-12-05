// Run with: npm test
// "Snap one question" (solveOneQuestion in server/pastQuestions.js, and the
// single mode of server/studyGuideHandler.js), with a stand-in for Claude.
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { test } from 'node:test'
import { estimateOneUsd, estimateSolveUsd, solveOneQuestion } from './pastQuestions.js'
import { handleStudyGuideRequest } from './studyGuideHandler.js'
import { plansFromEnv } from './plans.js'
import { createMeter, memoryStore } from './usageLimits.js'

const photo = { ref: 1, unit: 'Page', mediaType: 'image/jpeg', data: 'AAAA' }

function fakeClient(data) {
  const calls = []
  const stream = (params) => {
    calls.push(params)
    const emitter = new EventEmitter()
    const done = Promise.resolve().then(() => ({
      model: params.model,
      stop_reason: 'end_turn',
      content: [{ type: 'text', text: JSON.stringify(data) }],
      usage: { input_tokens: 2000, output_tokens: 1200 },
    }))
    return Object.assign(emitter, { finalMessage: () => done, abort() {} })
  }
  const messages = { stream }
  return { calls, client: { messages, beta: { messages } } }
}

const SOLVED = {
  found: true,
  course: 'Physics',
  number: '3b',
  question: 'A $2\\,\\Omega$ resistor carries $3$ A. Find the voltage.',
  marks: '4 marks',
  topic: 'ohm’s law',
  steps: ['$V = IR$', '$V = 3 \\times 2 = 6$ V'],
  answer: '$6$ V',
  tip: 'Keep the units.',
}

test('a photo is read and solved in one call, for the question the student names', async () => {
  const fake = fakeClient(SOLVED)
  let cost
  const result = await solveOneQuestion({ image: photo, focus: '3b', client: fake.client, model: 'claude-sonnet-4-6', onCost: (usd) => (cost = usd) })
  assert.equal(fake.calls.length, 1)
  const content = fake.calls[0].messages[0].content
  assert.equal(content[0].type, 'image')
  assert.match(content.at(-1).text, /solve only this one: "3b"/)
  assert.equal(result.single, true)
  assert.equal(result.title, 'Ohm’s law')
  assert.equal(result.questions.length, 1)
  assert.deepEqual(result.questions[0].steps, SOLVED.steps)
  assert.ok(cost > 0)
})

test('a typed question needs no photo', async () => {
  const fake = fakeClient(SOLVED)
  await solveOneQuestion({ text: 'Find the voltage across a 2 ohm resistor carrying 3 A.', client: fake.client, model: 'claude-sonnet-4-6' })
  const content = fake.calls[0].messages[0].content
  assert.ok(content.every((c) => c.type !== 'image'))
  assert.match(content.at(-1).text, /Solve this question:\n\nFind the voltage/)
})

test('a photo with no question is refused clearly', async () => {
  const fake = fakeClient({ ...SOLVED, found: false, question: '' })
  await assert.rejects(solveOneQuestion({ image: photo, client: fake.client, model: 'claude-sonnet-4-6' }), /couldn’t find a question in that photo/)
})

test('one question is estimated below even a one-page paper', () => {
  assert.ok(estimateOneUsd(true) < estimateSolveUsd(1) * 0.75)
  assert.ok(estimateOneUsd(false) < estimateOneUsd(true))
})

test('the single mode takes one photo or text, and the job holds one solved question', async () => {
  const store = memoryStore()
  const env = {}
  const meter = createMeter(store, { plans: plansFromEnv(env), env })
  const jobs = new Map()
  const jobStore = { set: async (id, v) => void jobs.set(id, v), get: async (id) => jobs.get(id) ?? null }
  let running
  const seen = []
  const call = async (body) => {
    const res = {
      writeHead(status) {
        this.status = status
      },
      setHeader() {},
      end(text) {
        this.body = JSON.parse(text)
      },
    }
    await handleStudyGuideRequest({ method: 'POST', headers: {} }, res, body, {
      store,
      meter,
      jobs: jobStore,
      enabled: true,
      getUser: async () => ({ id: 'u1', email: 'a@b.c' }),
      runInBackground: (p) => (running = p),
      solve: async () => assert.fail('a single question doesn’t use the paper solver'),
      solveOne: async (args) => {
        seen.push(args)
        return { kind: 'solutions', single: true, title: 'T', course: '', fileName: '', questions: [{ number: '1' }] }
      },
    })
    return res
  }
  assert.equal((await call({ mode: 'solve', single: true })).status, 400)
  assert.equal((await call({ mode: 'solve', single: true, images: [photo, { ...photo, ref: 2 }] })).status, 400)
  assert.equal((await call({ mode: 'solve', single: true, text: 'x'.repeat(5000) })).status, 400)

  const started = await call({ mode: 'solve', single: true, images: [photo], focus: 'Q2', text: 'only part (ii)' })
  assert.equal(started.status, 202)
  await running
  assert.equal(jobs.get(started.body.jobId).guide.single, true)
  assert.equal(seen[0].image.data, 'AAAA')
  assert.equal(seen[0].focus, 'Q2')
  assert.equal(seen[0].text, 'only part (ii)')
  assert.equal(seen[0].fast, true, 'Free solves with the fast model')

  const typed = await call({ mode: 'solve', single: true, text: 'Differentiate x^2.' })
  assert.equal(typed.status, 202)
  await running
  assert.equal(seen[1].image, undefined)
})
