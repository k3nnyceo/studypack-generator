// Run with: npm test
// The past-paper bank (server/paperBank.js): sharing, finding by course,
// duplicates, the daily limit, reports hiding a paper, and admin moderation.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { handleLibraryRequest } from './library.js'
import { ASKS_PER_DAY, cleanCourse, cleanYear, REPORTS_TO_HIDE, SHARES_PER_DAY, validatePaper } from './paperBank.js'
import { memoryStore } from './usageLimits.js'

const env = { ADMIN_EMAILS: 'boss@example.com' }
const paper = (extra = {}) => ({
  title: 'EEE 207 exam 2023',
  course: 'eee207',
  university: 'University of Lagos',
  year: '2022/2023',
  questions: [
    { number: '1a', question: 'Define accuracy.', marks: '4 marks', topic: 'Measurement', steps: ['Closeness to the true value.'], answer: 'How close a reading is to the true value.', tip: '' },
    { number: '1b', question: 'Define precision.', marks: '4 marks', topic: 'Measurement', steps: ['Repeatability.'], answer: 'How close repeated readings are.', tip: '' },
  ],
  ...extra,
})

function call(bankStore, method, query, { user = { id: 'u1', email: 'a@example.com' }, body = null } = {}) {
  let status
  let data
  const res = {
    writeHead(s) {
      status = s
    },
    setHeader() {},
    end(text) {
      data = JSON.parse(text)
    },
  }
  return handleLibraryRequest({ method, url: `/api/library?bank=1${query}`, headers: {} }, res, body, { bankStore, getUser: async () => user, env }).then(() => ({ status, data }))
}

test('course codes and years are tidied', () => {
  assert.equal(cleanCourse(' eee-207 '), 'EEE 207')
  assert.equal(cleanCourse('csc101'), 'CSC 101')
  assert.equal(cleanCourse('GST 111 Use of English'), 'GST 111')
  assert.equal(cleanYear('2022 / 2023'), '2022/2023')
  assert.equal(cleanYear('last year'), '')
  assert.equal(validatePaper({ ...paper(), course: '' }).error, 'Add the course code, e.g. EEE 207.')
  assert.equal(validatePaper({ ...paper(), questions: [{ question: 'x' }] }).error, 'This paper has no solved questions to share.')
})

test('a shared paper is found by course and opened by anyone', async () => {
  const store = memoryStore()
  const shared = await call(store, 'POST', '', { body: { paper: paper() } })
  assert.equal(shared.status, 200)
  assert.equal(shared.data.existing, false)

  const all = await call(store, 'GET', '', { user: null })
  assert.deepEqual(all.data.courses, [{ course: 'EEE 207', count: 1, real: 1 }])
  assert.equal(all.data.papers[0].count, 2)
  assert.equal(all.data.papers[0].hidden, undefined)

  const course = await call(store, 'GET', '&course=EEE207&university=university%20of%20lagos', { user: null })
  assert.equal(course.data.papers.length, 1)
  const other = await call(store, 'GET', '&course=EEE207&university=Covenant', { user: null })
  assert.equal(other.data.papers.length, 0)

  const opened = await call(store, 'GET', `&id=${shared.data.id}`, { user: null })
  assert.equal(opened.data.paper.questions.length, 2)
  assert.equal(opened.data.paper.by, undefined, 'the sharer stays anonymous')
})

test('sharing needs an account, and the same paper is listed once', async () => {
  const store = memoryStore()
  assert.equal((await call(store, 'POST', '', { user: null, body: { paper: paper() } })).status, 401)
  const first = await call(store, 'POST', '', { body: { paper: paper() } })
  const again = await call(store, 'POST', '', { user: { id: 'u2' }, body: { paper: paper({ title: 'Another title' }) } })
  assert.equal(again.data.id, first.data.id)
  assert.equal(again.data.existing, true)
})

test('a student can share a limited number of papers a day', async () => {
  const store = memoryStore()
  for (let i = 0; i < SHARES_PER_DAY; i++) {
    const r = await call(store, 'POST', '', { body: { paper: paper({ course: `CSC ${100 + i}` }) } })
    assert.equal(r.status, 200)
  }
  assert.equal((await call(store, 'POST', '', { body: { paper: paper({ course: 'CSC 999' }) } })).status, 429)
})

test('reports from different students hide a paper until an admin brings it back', async () => {
  const store = memoryStore()
  const { id } = (await call(store, 'POST', '', { body: { paper: paper() } })).data
  // The same student reporting twice counts once.
  await call(store, 'POST', `&report=${id}`, { body: { reason: 'wrong' } })
  await call(store, 'POST', `&report=${id}`, { body: { reason: 'wrong' } })
  assert.equal((await call(store, 'GET', `&id=${id}`)).status, 200)
  for (let i = 2; i <= REPORTS_TO_HIDE; i++) await call(store, 'POST', `&report=${id}`, { user: { id: `u${i}` }, body: { reason: 'wrong' } })
  assert.equal((await call(store, 'GET', `&id=${id}`)).status, 404)
  assert.equal((await call(store, 'GET', '')).data.papers.length, 0)

  assert.equal((await call(store, 'GET', '&admin=1')).status, 403)
  const admin = { id: 'boss', email: 'boss@example.com' }
  const queue = await call(store, 'GET', '&admin=1', { user: admin })
  assert.equal(queue.data.papers[0].reasons.wrong, REPORTS_TO_HIDE)

  assert.equal((await call(store, 'POST', `&show=${id}`)).status, 403)
  await call(store, 'POST', `&show=${id}`, { user: admin })
  assert.equal((await call(store, 'GET', `&id=${id}`)).status, 200)
  // Reviewed: another report doesn't hide it again.
  await call(store, 'POST', `&report=${id}`, { user: { id: 'u9' }, body: { reason: 'wrong' } })
  assert.equal((await call(store, 'GET', `&id=${id}`)).status, 200)
  await call(store, 'POST', `&hide=${id}`, { user: admin })
  assert.equal((await call(store, 'GET', `&id=${id}`)).status, 404)
})

test('reports need a known reason', async () => {
  const store = memoryStore()
  const { id } = (await call(store, 'POST', '', { body: { paper: paper() } })).data
  assert.equal((await call(store, 'POST', `&report=${id}`, { body: { reason: 'meh' } })).status, 400)
  assert.equal((await call(store, 'POST', '&report=abcdef123456', { body: { reason: 'wrong' } })).status, 404)
})

test('asking for a missing paper counts each student once and shows admins the most asked', async () => {
  const store = memoryStore()
  const ask = (user, headers = {}) =>
    handleLibraryRequest(
      { method: 'POST', url: '/api/library?bank=1&ask=1', headers },
      { writeHead() {}, setHeader() {}, end() {} },
      { course: 'mth101', university: 'University of Ibadan' },
      { bankStore: store, getUser: async () => user, env },
    )
  await ask({ id: 'u1' })
  await ask({ id: 'u1' })
  await ask(null, { 'x-forwarded-for': '1.2.3.4' })
  await ask(null, { 'x-forwarded-for': '1.2.3.4' })

  const found = await call(store, 'GET', '&course=MTH%20101', { user: null })
  assert.deepEqual(found.data, { papers: [], asked: 2 })
  const again = await call(store, 'POST', '&ask=1', { body: { course: 'MTH 101' } })
  assert.equal(again.data.already, true)
  assert.equal((await call(store, 'POST', '&ask=1', { body: { course: 'x' } })).status, 400)

  const overview = await call(store, 'GET', '', { user: null })
  assert.deepEqual(overview.data.wanted, [{ course: 'MTH 101', count: 2 }])

  const admin = await call(store, 'GET', '&admin=1', { user: { id: 'boss', email: 'boss@example.com' } })
  assert.equal(admin.data.asks[0].course, 'MTH 101')
  assert.equal(admin.data.asks[0].papers, 0)
  assert.deepEqual(admin.data.asks[0].universities, [{ name: 'University of Ibadan', count: 2 }])

  // Once a paper is shared, the course leaves the wanted list but admins still see the asks.
  await call(store, 'POST', '', { body: { paper: paper({ course: 'MTH 101' }) } })
  assert.deepEqual((await call(store, 'GET', '', { user: null })).data.wanted, [])
  assert.equal((await call(store, 'GET', '&admin=1', { user: { id: 'boss', email: 'boss@example.com' } })).data.asks[0].papers, 1)
})

test('a student can only ask for so many papers a day', async () => {
  const store = memoryStore()
  for (let i = 0; i < ASKS_PER_DAY; i++) assert.equal((await call(store, 'POST', '&ask=1', { body: { course: `ABC ${100 + i}` } })).status, 200)
  const over = await call(store, 'POST', '&ask=1', { body: { course: 'ABC 999' } })
  assert.equal(over.status, 429)
  assert.equal((await call(store, 'GET', '&course=ABC%20999', { user: null })).data.asked, 0)
})

test('students who asked while signed in get one email when the paper is shared', async () => {
  const store = memoryStore()
  const sent = []
  const req = (method, query, user, body) => {
    let status
    let data
    const res = { writeHead: (s) => (status = s), setHeader() {}, end: (t) => (data = JSON.parse(t)) }
    return handleLibraryRequest({ method, url: `/api/library?bank=1${query}`, headers: {} }, res, body, {
      bankStore: store,
      getUser: async () => user,
      env,
      send: { email: async (m) => sent.push(m) },
    }).then(() => ({ status, data }))
  }
  const ada = { id: 'ada', email: 'ada@example.com', name: 'Ada Obi' }
  const asked = await req('POST', '&ask=1', ada, { course: 'EEE 207' })
  assert.equal(asked.data.emailed, true)
  await req('POST', '&ask=1', null, { course: 'EEE 207' })
  // The sharer asked too, but isn't emailed about their own paper.
  await req('POST', '&ask=1', { id: 'u1', email: 'a@example.com' }, { course: 'EEE 207' })

  await req('POST', '', { id: 'u1', email: 'a@example.com' }, { paper: paper() })
  assert.equal(sent.length, 1)
  assert.equal(sent[0].to, 'ada@example.com')
  assert.equal(sent[0].subject, 'EEE 207 past questions are in the bank')
  assert.match(sent[0].text, /Hi Ada,/)
  assert.match(sent[0].text, /\?paper=[a-z0-9]+&ref=paper-asked/)

  // Only once: another paper for the course sends nothing more.
  await req('POST', '', { id: 'u2', email: 'b@example.com' }, { paper: paper({ year: '2021/2022', questions: [{ question: 'Define drift.', answer: 'Slow change.' }] }) })
  assert.equal(sent.length, 1)
})

test('admins add practice papers: labelled, no university, no emails, and the course can still be asked for', async () => {
  const store = memoryStore()
  const sent = []
  const req = (method, query, user, body) => {
    let status
    let data
    const res = { writeHead: (s) => (status = s), setHeader() {}, end: (t) => (data = JSON.parse(t)) }
    return handleLibraryRequest({ method, url: `/api/library?bank=1${query}`, headers: {} }, res, body, {
      bankStore: store,
      getUser: async () => user,
      env,
      send: { email: async (m) => sent.push(m) },
    }).then(() => ({ status, data }))
  }
  const admin = { id: 'boss', email: 'boss@example.com' }
  const ada = { id: 'ada', email: 'ada@example.com', name: 'Ada' }
  await req('POST', '&ask=1', ada, { course: 'EEE 207' })

  assert.equal((await req('POST', '&practice=1', ada, { paper: paper() })).status, 403)
  const added = await req('POST', '&practice=1', admin, { paper: paper({ university: '', year: '2022/2023', title: '' }) })
  assert.equal(added.status, 200)
  assert.equal(sent.length, 0)

  const one = (await req('GET', `&id=${added.data.id}`, null)).data.paper
  assert.equal(one.practice, true)
  assert.equal(one.university, 'StudyPack')
  assert.equal(one.year, '')
  assert.equal(one.title, 'EEE 207 practice questions')

  const all = (await req('GET', '', null)).data
  assert.deepEqual(all.courses, [{ course: 'EEE 207', count: 1, real: 0 }])
  assert.deepEqual(all.universities, [])
  assert.deepEqual(all.wanted, [{ course: 'EEE 207', count: 1 }])

  // A university filter still shows practice papers, after real ones.
  await req('POST', '', { id: 'u1', email: 'a@example.com' }, { paper: paper() })
  assert.equal(sent.length, 1)
  const found = (await req('GET', '&course=EEE 207&university=University of Lagos', null)).data.papers
  assert.deepEqual(found.map((p) => Boolean(p.practice)), [false, true])
  assert.deepEqual((await req('GET', '', null)).data.wanted, [])
})
