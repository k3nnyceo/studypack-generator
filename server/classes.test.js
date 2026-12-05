// Run with: npm test
// Class leaderboards: the week's points (src/lib/classBoard.js) and the class
// requests (server/classes.js, through server/library.js).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cleanName, rank, scoreWeek, weekRange } from '../src/lib/classBoard.js'
import { handleLibraryRequest, memoryLibraryStore } from './library.js'
import { MAX_OWNED, memoryClassStore } from './classes.js'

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
  assert.equal((await call(null, 'GET', `class=${id}`)).status, 401)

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
