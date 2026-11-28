// Run with: npm test
// "Solve past questions" (server/pastQuestions.js, and its job mode in
// server/studyGuideHandler.js), with a stand-in for Claude.
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { test } from 'node:test'
import { estimateSolveUsd, solvePastQuestions } from './pastQuestions.js'
import { handleStudyGuideRequest } from './studyGuideHandler.js'
import { plansFromEnv } from './plans.js'
import { createMeter, memoryStore } from './usageLimits.js'

const QUESTIONS = [
  { number: '1a', question: 'Find $x$ if $2x + 3 = 7$.', marks: '5 marks' },
  { number: '1b', question: 'Differentiate $x^3$.', marks: '5 marks' },
  { number: '2', question: 'State Ohm’s law.', marks: '' },
]
const page = (ref) => ({ ref, unit: 'Page', mediaType: 'image/jpeg', data: 'AAAA' })

function fakeClient() {
  const calls = []
  const stream = (params) => {
    const instruction = params.messages[0].content.at(-1).text
    const reading = 'questions' in params.output_config.format.schema.properties
    calls.push({ reading, params })
    const numbers = [...instruction.matchAll(/^Question (\S+?)(?: \(|:)/gm)].map((m) => m[1])
    const data = reading
      ? { title: 'MTH 101 Past Questions', course: 'MTH 101', questions: QUESTIONS }
      : { solutions: numbers.map((n) => ({ number: n, topic: `Topic ${n}`, steps: [`Step for ${n}`], answer: `Answer ${n}`, tip: 'Check units.' })) }
    const emitter = new EventEmitter()
    const done = Promise.resolve().then(() => {
      emitter.emit('streamEvent', { type: 'message_start' })
      return { model: params.model, stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(data) }], usage: { input_tokens: 100, output_tokens: 500 } }
    })
    return Object.assign(emitter, { finalMessage: () => done, abort() {} })
  }
  const messages = { stream }
  return { calls, client: { messages, beta: { messages } } }
}

test('the paper is read once, then every question is solved, in order, with the pages cached', async () => {
  const fake = fakeClient()
  let cost = null
  const result = await solvePastQuestions({ images: [page(1), page(2)], fileName: 'mth101.pdf', client: fake.client, model: 'claude-sonnet-4-6', onCost: (usd) => (cost = usd) })
  assert.equal(result.kind, 'solutions')
  assert.equal(result.title, 'MTH 101 Past Questions')
  assert.deepEqual(result.questions.map((q) => [q.number, q.answer]), [['1a', 'Answer 1a'], ['1b', 'Answer 1b'], ['2', 'Answer 2']])
  assert.equal(result.questions[0].question, 'Find $x$ if $2x + 3 = 7$.')
  assert.equal(fake.calls.filter((c) => c.reading).length, 1)
  assert.equal(fake.calls.filter((c) => !c.reading).length, 2, 'three questions, two per call')
  const content = fake.calls[1].params.messages[0].content
  assert.equal(content.filter((b) => b.type === 'image').length, 2)
  assert.ok(content.at(-2).cache_control, 'the last page closes the cached prefix')
  assert.ok(cost > 0)
})

test('the estimate is a few hundred naira on the fast model, more on the main one', () => {
  const fast = estimateSolveUsd(6, true) * 1600
  const main = estimateSolveUsd(6, false) * 1600
  assert.ok(fast > 50 && fast < 600, `fast ₦${fast.toFixed(0)}`)
  assert.ok(main > fast)
})

test('solving needs a sign-in, pages within the limit, and fits the allowance; the job holds the solutions', async () => {
  const store = memoryStore()
  const env = {}
  const meter = createMeter(store, { plans: plansFromEnv(env), env })
  const jobs = new Map()
  const jobStore = { set: async (id, v) => void jobs.set(id, v), get: async (id) => jobs.get(id) ?? null }
  let running
  const call = async (body, user = { id: 'u1', email: 'a@b.c' }) => {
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
      getUser: async () => user,
      runInBackground: (p) => (running = p),
      solve: async ({ images, fast }) => ({ kind: 'solutions', title: 'T', course: '', fileName: '', questions: [{ number: '1', pages: images.length, fast }] }),
    })
    return res
  }
  assert.equal((await call({ mode: 'solve', images: [page(1)] }, null)).status, 401)
  assert.equal((await call({ mode: 'solve', images: [] })).status, 400)
  assert.equal((await call({ mode: 'solve', images: Array.from({ length: 13 }, (_, i) => page(i + 1)) })).status, 400)
  const started = await call({ mode: 'solve', fileName: 'paper.pdf', images: [page(1), page(2)] })
  assert.equal(started.status, 202)
  await running
  const job = jobs.get(started.body.jobId)
  assert.equal(job.status, 'done')
  assert.deepEqual(job.guide.questions[0], { number: '1', pages: 2, fast: true }, 'Free solves with the fast model')
})
