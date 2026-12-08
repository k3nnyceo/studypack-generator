// Run with: npm test
// Class leaderboards: the week's points (src/lib/classBoard.js) and the class
// requests (server/classes.js, through server/library.js).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cleanName, rank, scoreWeek, weekRange } from '../src/lib/classBoard.js'
import { handleLibraryRequest, memoryLibraryStore } from './library.js'
import { classNudge, classStats, handleClasses, MAX_OWNED, memoryClassStore } from './classes.js'
import { reminderFor } from './reminders.js'
import { shareNudge, winnerText } from '../src/lib/classes.js'
import { winnerFileName, winnerSvg } from '../src/lib/winnerImage.js'

// Wednesday 10 December 2026, 12:00 in Lagos.
const NOW = Date.UTC(2026, 11, 10, 11)
const HOUR = 60 * 60 * 1000

test('a week runs Monday to Sunday, Lagos time', () => {
  const w = weekRange(NOW)
  assert.deepEqual(w.days, ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'])
  assert.equal(w.start, Date.UTC(2026, 11, 6, 23))
  assert.equal(weekRange(NOW, 1).days[0], '2026-11-30')
  // 00:30 Monday in Lagos is still Sunday in UTC, but already the new week.
  assert.equal(weekRange(Date.UTC(2026, 11, 13, 23, 30)).days[0], '2026-12-14')
})

test('points: focus minutes (capped a day), quiz answers and flashcards this week', () => {
  const w = weekRange(NOW)
  const progress = {
    devices: {
      phone: { xp: 0, days: { '2026-12-08': 30, '2026-12-09': 500, '2026-12-01': 90 } },
      laptop: { xp: 0, days: { '2026-12-08': 15 } },
    },
    results: {
      packA: { q1: { at: NOW - HOUR }, q2: { at: NOW - 10 * 24 * HOUR } },
      packB: { q1: { at: NOW - 2 * HOUR } },
    },
    cards: { packA: { c1: { at: NOW - HOUR }, c2: { due: NOW } } },
  }
  assert.deepEqual(scoreWeek(progress, w), { points: 45 + 240 + 2 * 2 + 1, minutes: 285, answered: 2, cards: 1 })
  assert.deepEqual(scoreWeek(progress, w, 'packA'), { points: 285 + 2 + 1, minutes: 285, answered: 1, cards: 1 })
  assert.deepEqual(scoreWeek(null, w), { points: 0, minutes: 0, answered: 0, cards: 0 })
})

test('equal points share a place', () => {
  const r = rank([
    { name: 'Bola', points: 10 },
    { name: 'Ada', points: 30 },
    { name: 'Chi', points: 10 },
    { name: 'Dayo', points: 0 },
  ])
  assert.deepEqual(
    r.map((x) => [x.name, x.place]),
    [
      ['Ada', 1],
      ['Bola', 2],
      ['Chi', 2],
      ['Dayo', 4],
    ],
  )
  assert.equal(cleanName('  <b>Ada</b>\n  O. '), 'bAda/b O.')
})

function setup() {
  const library = memoryLibraryStore()
  const classes = memoryClassStore()
  const users = {
    rep: { id: 'rep', email: 'rep@example.com', name: 'Rep' },
    ada: { id: 'ada', email: 'ada@example.com', name: 'Ada' },
    bola: { id: 'bola', email: 'bola@example.com', name: 'Bola' },
  }
  const call = async (who, method, query, body = null) => {
    const res = {
      writeHead(status) {
        this.status = status
      },
      setHeader() {},
      end(text) {
        this.body = JSON.parse(text)
      },
    }
    await handleLibraryRequest({ method, url: `/api/library?${query}`, headers: {} }, res, body, {
      store: library,
      classStore: classes,
      getUser: async () => users[who] ?? null,
    })
    return res
  }
  return { library, classes, call }
}

test('a rep starts a class with a pack, students join, and the board ranks them', async () => {
  const { library, call } = setup()
  const guide = { title: 'EEE 207', modules: [] }
  await library.put('rep', { id: 'p1', title: 'Measurement', course: 'EEE 207', fingerprint: 'print1', guide })

  assert.equal((await call('rep', 'POST', 'class=1', { name: 'x', displayName: 'Rep' })).status, 400)
  const made = await call('rep', 'POST', 'class=1', { name: 'EEE 207 · 300L', displayName: 'Course Rep', packId: 'p1' })
  assert.equal(made.status, 200)
  const id = made.body.class.id
  assert.match(id, /^[a-z0-9]{8}$/)
  assert.equal(made.body.class.pack.fingerprint, 'print1')

  // Before joining: a preview, no board, no pack.
  const preview = await call('ada', 'GET', `class=${id}`)
  assert.equal(preview.body.class.isMember, false)
  assert.equal(preview.body.board, undefined)
  assert.equal((await call('ada', 'GET', `class=${id}&pack=1`)).status, 403)
  // Signed out: only what the class is, so the link makes sense before sign-in.
  const outside = await call(null, 'GET', `class=${id}`)
  assert.equal(outside.status, 200)
  assert.deepEqual(outside.body.class, { id, name: 'EEE 207 · 300L', ownerName: 'Course Rep', members: 1, pack: { title: 'Measurement' }, isMember: false, isOwner: false })
  assert.equal(outside.body.board, undefined)
  assert.equal((await call(null, 'GET', `class=${id}&pack=1`)).status, 401)
  assert.equal((await call(null, 'GET', 'class=1')).status, 401)
  assert.equal((await call(null, 'POST', `class=${id}&join=1`, { displayName: 'Ada' })).status, 401)
  assert.equal((await call(null, 'GET', 'class=nothere1')).status, 404)
  assert.equal((await call(null, 'GET', 'class=BAD')).status, 401)

  assert.equal((await call('ada', 'POST', `class=${id}&join=1`, { displayName: 'A' })).status, 400)
  assert.equal((await call('ada', 'POST', `class=${id}&join=1`, { displayName: 'Ada' })).status, 200)
  assert.equal((await call('bola', 'POST', `class=${id}&join=1`, { displayName: 'Bola' })).status, 200)
  assert.deepEqual((await call('ada', 'GET', `class=${id}&pack=1`)).body.guide, guide)

  const recent = Date.now() - 60 * 1000
  await library.setProgress('ada', { devices: { d: { days: {} } }, results: { print1: { q1: { at: recent }, q2: { at: recent } }, other: { q1: { at: recent } } } })
  await library.setProgress('bola', { devices: { d: { days: {} } }, cards: { print1: { c1: { at: recent } } } })

  const board = await call('ada', 'GET', `class=${id}`)
  assert.equal(board.status, 200)
  assert.deepEqual(
    board.body.board.map((r) => [r.name, r.points, r.place, r.me]),
    [
      ['Ada', 4, 1, true],
      ['Bola', 1, 2, false],
      ['Course Rep', 0, 3, false],
    ],
  )
  assert.ok(board.body.board.every((r) => !('user' in r) && r.mid))
  assert.equal(JSON.stringify(board.body).includes('@'), false, 'no emails on the board')

  const mine = await call('bola', 'GET', 'class=1')
  assert.deepEqual(
    mine.body.classes.map((c) => [c.name, c.place, c.members, c.isOwner]),
    [['EEE 207 · 300L', 2, 3, false]],
  )

  // Only the rep removes; the rep can't leave; a student can.
  const bolaMid = board.body.board.find((r) => r.name === 'Bola').mid
  assert.equal((await call('ada', 'POST', `class=${id}&remove=${bolaMid}`, {})).status, 403)
  assert.equal((await call('rep', 'POST', `class=${id}&leave=1`, {})).status, 400)
  assert.equal((await call('rep', 'POST', `class=${id}&remove=${bolaMid}`, {})).status, 200)
  assert.equal((await call('bola', 'GET', 'class=1')).body.classes.length, 0)
  assert.equal((await call('ada', 'POST', `class=${id}&leave=1`, {})).status, 200)
  assert.equal((await call('ada', 'GET', `class=${id}`)).body.class.isMember, false)

  assert.equal((await call('ada', 'POST', `class=${id}&delete=1`, {})).status, 403)
  assert.equal((await call('rep', 'POST', `class=${id}&delete=1`, {})).status, 200)
  assert.equal((await call('rep', 'GET', `class=${id}`)).status, 404)
  assert.equal((await call('rep', 'GET', 'class=1')).body.classes.length, 0)
})

test('bad links and limits', async () => {
  const { call } = setup()
  assert.equal((await call('ada', 'GET', 'class=NOPE')).status, 400)
  assert.equal((await call('ada', 'GET', 'class=abcdefgh')).status, 404)
  assert.equal((await call('ada', 'POST', 'class=1', { name: 'Class', displayName: 'Ada', packId: 'missing' })).status, 404)
  for (let i = 0; i < MAX_OWNED; i++) assert.equal((await call('ada', 'POST', 'class=1', { name: `Class ${i}`, displayName: 'Ada' })).status, 200)
  assert.equal((await call('ada', 'POST', 'class=1', { name: 'One more', displayName: 'Ada' })).status, 409)
})

// Daily nudges (classNudge, and how reminderFor ranks them).
const runAt = (y, m, d) => Date.UTC(y, m, d, 16) // 17:00 in Lagos, when the daily run goes
const TUE = runAt(2026, 11, 8)
const WED = runAt(2026, 11, 9)
const NEXT_MON = runAt(2026, 11, 14)

async function classOf(minutes) {
  const library = memoryLibraryStore()
  const store = memoryClassStore()
  const c = { id: 'abcdefgh', name: 'EEE 207', owner: 'ada', ownerName: 'Ada', pack: null, createdAt: 0 }
  await store.putClass(c)
  for (const [i, user] of Object.keys(minutes).entries()) await store.addMember(c.id, user, { mid: `m${i}`, name: user[0].toUpperCase() + user.slice(1), joinedAt: 0 })
  const study = async (day) => {
    for (const [user, m] of Object.entries(minutes)) await library.setProgress(user, { devices: { d: { days: day(m) } } })
  }
  return { library, store, study }
}

test('nudges: close behind, then passed, then last week’s result on Monday', async () => {
  const { library, store, study } = await classOf({ ada: 50, bola: 40, chi: 5 })
  await study((m) => ({ '2026-12-08': m }))
  const nudge = (user, now) => classNudge({ store, library, user, now })

  // Tuesday: nobody has a place from yesterday yet, so only "close".
  const tue = { ada: await nudge('ada', TUE), bola: await nudge('bola', TUE), chi: await nudge('chi', TUE) }
  assert.equal(tue.ada, null, 'top of the table: nothing to chase')
  assert.deepEqual(tue.bola, { kind: 'close', title: '10 points behind Ada in EEE 207', body: 'You’re #2. One focus session or a quick quiz puts you ahead.', url: '/#/class' })
  assert.equal(tue.chi, null, '35 points behind is not close')

  // Wednesday: Bola studies 70 more minutes and passes Ada.
  await library.setProgress('bola', { devices: { d: { days: { '2026-12-08': 40, '2026-12-09': 70 } } } })
  const run = new Map()
  const wed = await classNudge({ store, library, user: 'ada', now: WED, run })
  assert.equal(wed.kind, 'passed')
  assert.equal(wed.title, 'Bola passed you in EEE 207')
  assert.match(wed.body, /#2 now, 60 points behind Bola/)
  assert.equal((await classNudge({ store, library, user: 'bola', now: WED, run })), null)

  // The next Monday: last week's table.
  const mon = { bola: await nudge('bola', NEXT_MON), ada: await nudge('ada', NEXT_MON) }
  assert.equal(mon.bola.title, 'You came top in EEE 207 last week! 🏆')
  assert.equal(mon.bola.body, '110 points. A new table starts today: keep your crown.')
  assert.equal(mon.ada.title, 'Bola came top in EEE 207 last week')
  assert.equal(mon.ada.body, 'You finished #2 of 3. A new table starts today: your chance to win it.')
})

test('the reminder ranks class news among its own messages', () => {
  const passed = { kind: 'passed', title: 'Bola passed you in EEE 207', body: '…', url: '/#/class' }
  const close = { kind: 'close', title: '5 points behind Bola in EEE 207', body: '…', url: '/#/class' }
  const streak = { last: '2026-12-07', count: 4 }
  const exam = { exams: [{ id: 'e', course: 'EEE 207', date: '2026-12-10' }] }
  assert.match(reminderFor({ progress: { plan: exam }, now: TUE, nudge: passed }).title, /exam in 2 days/)
  assert.equal(reminderFor({ progress: { streak }, now: TUE, nudge: passed }).title, 'Bola passed you in EEE 207')
  assert.equal(reminderFor({ progress: { streak }, now: TUE, nudge: close }).title, 'Keep your 4-day streak')
  assert.equal(reminderFor({ progress: {}, now: TUE, nudge: close }).url, '/#/class')
  assert.equal(reminderFor({ progress: { streak: { last: '2026-12-08', count: 4 } }, now: TUE, nudge: passed }), null, 'studied today: no reminder')
})

test('the daily run sends class news to students with reminders on', async () => {
  const library = memoryLibraryStore()
  const classes = memoryClassStore()
  const c = { id: 'abcdefgh', name: 'EEE 207', owner: 'rep', ownerName: 'Rep', pack: null, createdAt: 0 }
  await classes.putClass(c)
  await classes.addMember(c.id, 'rep', { mid: 'm1', name: 'Rep', joinedAt: 0 })
  await classes.addMember(c.id, 'ada', { mid: 'm2', name: 'Ada', joinedAt: 0 })
  // This week and last, so there's news on a Monday too.
  const day = (back) => new Date(Date.now() + 3600e3 - back * 24 * 3600e3).toISOString().slice(0, 10)
  await library.setProgress('rep', { devices: { d: { days: { [day(0)]: 50, [day(7)]: 50 } } } })
  await library.setProgress('ada', { devices: { d: { days: { [day(0)]: 40, [day(7)]: 40 } } } })
  await library.setPush('ada', [{ endpoint: 'https://push.example/ada', keys: { p256dh: 'k', auth: 'a' } }])

  const sent = []
  const res = {
    writeHead(status) {
      this.status = status
    },
    setHeader() {},
    end(text) {
      this.body = JSON.parse(text)
    },
  }
  await handleLibraryRequest({ method: 'GET', url: '/api/library?cron=daily', headers: { authorization: 'Bearer s3cret' } }, res, null, {
    store: library,
    classStore: classes,
    env: { CRON_SECRET: 's3cret', VAPID_PUBLIC_KEY: 'pub', VAPID_PRIVATE_KEY: 'priv' },
    send: { push: async (device, payload) => sent.push(JSON.parse(payload)) },
  })
  assert.equal(res.status, 200)
  assert.equal(sent.length, 1)
  assert.equal(sent[0].url, '/#/class')
  assert.match(sent[0].title, /EEE 207/)
})

test('admins see every class: who joined, who studied this week and last', async () => {
  const { library, classes, call } = setup()
  const a = (await call('rep', 'POST', 'class=1', { name: 'EEE 207 · 300L', displayName: 'Rep' })).body.class.id
  await call('ada', 'POST', `class=${a}&join=1`, { displayName: 'Ada' })
  await call('bola', 'POST', `class=${a}&join=1`, { displayName: 'Bola' })
  const b = (await call('ada', 'POST', 'class=1', { name: 'MTH 101', displayName: 'Ada' })).body.class.id
  await classes.putClass({ ...(await classes.getClass(b)), createdAt: Date.now() + 1000 })
  // Ada joined last month: she isn't new this week.
  await classes.addMember(a, 'ada', { ...(await classes.getMember(a, 'ada')), joinedAt: Date.now() - 40 * 24 * HOUR })
  const recent = Date.now() - 60 * 1000
  await library.setProgress('ada', { devices: { d: { days: {} } }, results: { x: { q1: { at: recent } } } })
  await library.setProgress('bola', { devices: { d: { days: {} } }, results: { x: { q1: { at: Date.now() - 8 * 24 * HOUR } } } })

  const stats = await classStats({ store: classes, library })
  assert.deepEqual(stats.totals, { classes: 2, newThisWeek: 2, students: 3, activeThisWeek: 1, activeLastWeek: stats.totals.activeLastWeek })
  const row = stats.classes.find((c) => c.id === a)
  assert.equal(stats.classes[0].id, b, 'newest first')
  assert.deepEqual([row.name, row.ownerName, row.members, row.joinedThisWeek, row.activeThisWeek, row.points], ['EEE 207 · 300L', 'Rep', 3, 2, 1, 2])
  assert.equal(JSON.stringify(stats).includes('@'), false, 'no emails')

  // Only admins.
  assert.equal((await call('ada', 'GET', 'class=1&admin=1')).status, 403)
  const res = { writeHead(s) { this.status = s }, setHeader() {}, end(t) { this.body = JSON.parse(t) } }
  const admin = { id: 'boss', email: 'boss@example.com' }
  await handleClasses({ method: 'GET' }, res, new URLSearchParams('class=1&admin=1'), null, { store: classes, library, user: admin, env: { ADMIN_EMAILS: 'boss@example.com' } })
  assert.equal(res.status, 200)
  assert.equal(res.body.totals.classes, 2)
})

test('the starter is nudged to share again: new week, alone, or a small class', () => {
  const week = weekRange(NOW) // Wednesday: day 3 of the week
  const monday = weekRange(NOW).start + HOUR
  const lastWeek = [{ name: 'Chiamaka', points: 351 }]
  const fresh = shareNudge({ name: 'EEE 207', members: 12, lastWeek, week, now: monday })
  assert.equal(fresh.kind, 'week')
  assert.match(fresh.text, /Last week in EEE 207: Chiamaka came top with 351 points/)
  // Later in the week, or with nobody scoring last week: about growing the class.
  assert.equal(shareNudge({ name: 'EEE 207', members: 12, lastWeek, week, now: NOW }).kind, 'grow')
  assert.equal(shareNudge({ name: 'EEE 207', members: 12, lastWeek: [], week, now: monday }).kind, 'grow')
  assert.match(shareNudge({ name: 'EEE 207', members: 12, week, now: NOW }).title, /^12 joined/)
  assert.equal(shareNudge({ name: 'EEE 207', members: 1, week, now: NOW }).kind, 'alone')
  // A big class isn't nudged mid-week.
  assert.equal(shareNudge({ name: 'EEE 207', members: 30, week, now: NOW }), null)
  assert.equal(shareNudge({ name: 'EEE 207', members: 30, lastWeek, week, now: monday }).kind, 'week')
})

test('members get last week’s top three for the winner picture', async () => {
  const { library, store, study } = await classOf({ ada: 50, bola: 40, chi: 40, dayo: 5, efe: 0 })
  await study((m) => ({ '2026-12-08': m }))
  const res = {
    writeHead(status) {
      this.status = status
    },
    setHeader() {},
    end(text) {
      this.body = JSON.parse(text)
    },
  }
  const params = new URLSearchParams('class=abcdefgh')
  await handleClasses({ method: 'GET' }, res, params, null, { store, library, user: { id: 'ada' }, now: NOW + 7 * 24 * HOUR })
  assert.equal(res.status, 200)
  assert.deepEqual(res.body.lastTop, [
    { place: 1, name: 'Ada', points: 50 },
    { place: 2, name: 'Bola', points: 40 },
    { place: 2, name: 'Chi', points: 40 },
  ])
  assert.deepEqual(res.body.lastWeek, [{ name: 'Ada', points: 50 }])
})

test('the winner picture: class, winner, points, the next places, and the week', () => {
  const week = weekRange(NOW)
  const top = [
    { place: 1, name: 'Chiamaka', points: 305 },
    { place: 2, name: 'Tunde <3', points: 165 },
    { place: 3, name: 'Ifeoma', points: 105 },
  ]
  const svg = winnerSvg({ className: 'EEE 207 Group B', top, week })
  assert.match(svg, /^<svg[^>]+width="1080" height="1350"/)
  for (const text of ['EEE 207 Group B', 'LAST WEEK’S WINNER', 'Chiamaka', '305 points', 'Tunde &lt;3', '165 pts', 'Ifeoma', '30 Nov – 6 Dec', 'studypack-generator.vercel.app']) assert.ok(svg.includes(text), text)
  // A tie at the top: both names, and no runners-up box.
  const tied = winnerSvg({ className: 'MTH 101', top: [{ place: 1, name: 'Ada', points: 50 }, { place: 1, name: 'Bola', points: 50 }], week })
  assert.ok(tied.includes('Ada &amp; Bola') && tied.includes('TOP OF THE CLASS') && !tied.includes(' pts<'))
  assert.equal(winnerFileName('EEE 207: Group B!'), 'eee-207-group-b-winner.jpg')
  assert.ok(winnerText('MTH 101', [{ name: 'Ada', points: 50 }, { name: 'Bola', points: 50 }]).startsWith('🏆 Last week in MTH 101: Ada & Bola came top with 50 points.'))
})
