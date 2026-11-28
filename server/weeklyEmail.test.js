// Run with: npm test
// The weekly progress email (server/weeklyEmail.js, through server/library.js).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { handleLibraryRequest, memoryLibraryStore } from './library.js'
import { checkUnsubscribe, isSunday, unsubscribeSignature, weeklyEmail, weeklySummary } from './weeklyEmail.js'

// Sunday 29 November 2026, 5pm in Lagos.
const NOW = Date.parse('2026-11-29T16:00:00Z')
const DAY = 24 * 60 * 60 * 1000
const progress = {
  devices: {
    phone: { xp: 300, sessions: 9, days: { '2026-11-29': 50, '2026-11-27': 40, '2026-11-10': 90 } },
    laptop: { xp: 100, sessions: 2, days: { '2026-11-25': 110 } },
  },
  streak: { last: '2026-11-29', count: 5, best: 7 },
  plan: { exams: [{ id: 'e', course: 'MTH 101 Elementary Maths', date: '2026-12-08' }] },
  cards: { pack: { a: { box: 2, due: NOW - 1, at: NOW - DAY }, b: { box: 1, due: NOW + DAY, at: NOW - 2 * DAY }, c: { box: 3, due: NOW + DAY, at: NOW - 20 * DAY } } },
  results: { pack: { q1: { last: true, at: NOW - DAY }, q2: { last: false, at: NOW - DAY }, q3: { last: true, at: NOW - 30 * DAY } } },
}

test('the week adds up focus time across devices, cards, quiz answers and what’s coming', () => {
  assert.ok(isSunday(NOW))
  assert.deepEqual(weeklySummary({ progress, fingerprints: new Set(['pack']), now: NOW }), {
    minutes: 200,
    daysActive: 3,
    cardsReviewed: 2,
    answered: 2,
    right: 1,
    streak: 5,
    level: 5,
    due: 1,
    exams: [{ label: 'MTH 101', daysLeft: 9 }],
  })
  assert.equal(weeklySummary({ progress: { devices: {} }, now: NOW }), null, 'nothing to tell')
})

test('the email says it plainly, with an unsubscribe link', () => {
  const summary = weeklySummary({ progress, fingerprints: new Set(['pack']), now: NOW })
  const email = weeklyEmail(summary, { name: 'Ada Obi', siteUrl: 'https://x.test', unsubscribeUrl: 'https://x.test/stop' })
  assert.equal(email.subject, 'Your week on StudyPack: 3 h 20 min studied')
  assert.match(email.text, /^Hi Ada,/)
  assert.match(email.text, /3 h 20 min of focused study, on 3 days/)
  assert.match(email.text, /2 quiz questions answered, 50% right/)
  assert.match(email.text, /Coming up: MTH 101 in 9 days\./)
  assert.match(email.html, /href="https:\/\/x.test\/stop"/)
  const idle = weeklyEmail({ ...summary, minutes: 0, cardsReviewed: 0, answered: 0 }, { name: '', siteUrl: 'https://x.test', unsubscribeUrl: 'u' })
  assert.equal(idle.subject, 'MTH 101 is in 9 days: time to start')
})

const env = { CRON_SECRET: 's3cret', SESSION_SECRET: 'test-secret' }
const ada = { id: 'u-ada', email: 'ada@example.com', name: 'Ada Obi' }

async function call(store, method, url, { body = null, headers = {}, user = ada, send } = {}) {
  const res = {
    writeHead(status) {
      this.status = status
    },
    end(text) {
      try {
        this.body = JSON.parse(text)
      } catch {
        this.body = text
      }
    },
  }
  await handleLibraryRequest({ method, url, headers }, res, body, { store, env, getUser: async () => user, send })
  return res
}

test('students opt in, get one email on Sunday, and can stop it from the link', async () => {
  const store = memoryLibraryStore()
  assert.deepEqual((await call(store, 'GET', '/api/library?weekly=1')).body, { on: false, available: true })
  await call(store, 'PUT', '/api/library?weekly=1', { body: { on: true } })
  await store.setProgress(ada.id, { ...progress, devices: { phone: { xp: 10, sessions: 1, days: { [new Date(Date.now() + 3600e3).toISOString().slice(0, 10)]: 30 } } } })

  const sent = []
  const send = { forceWeekly: true, email: async (message) => sent.push(message) }
  const auth = { authorization: 'Bearer s3cret' }
  assert.deepEqual((await call(store, 'GET', '/api/library?cron=daily', { headers: auth, send })).body.weekly, { students: 1, sent: 1 })
  assert.equal(sent[0].to, 'ada@example.com')
  assert.equal((await call(store, 'GET', '/api/library?cron=daily', { headers: auth, send })).body.weekly.sent, 0, 'once a day at most')

  const link = sent[0].text.match(/Stop them: (\S+)/)[1]
  const url = link.replace('https://studypack-generator.vercel.app', '')
  assert.equal((await call(store, 'GET', url.replace(/s=[^&]+/, 's=forged'), { user: null })).status, 400)
  assert.equal((await call(store, 'GET', url, { user: null })).status, 200)
  assert.deepEqual(await store.weeklyUsers(), [])
})

test('unsubscribe signatures only work for their own account', () => {
  const sig = unsubscribeSignature('u-ada', env)
  assert.ok(checkUnsubscribe('u-ada', sig, env))
  assert.ok(!checkUnsubscribe('u-bola', sig, env))
})
