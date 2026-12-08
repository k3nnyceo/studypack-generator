// Class leaderboards, through /api/library?class=… (server/library.js): a
// course rep starts a class, shares its link in the class WhatsApp group, and
// everyone who joins sees a weekly points table. Points come from each
// member's synced study progress (src/lib/classBoard.js), so there's nothing
// extra to track. A class can carry a study pack, which members add to their
// library; then quiz and flashcard points count only from that pack.
//
//   GET  ?class=1                      { classes }  the student's classes
//   GET  ?class=<id>                   { class, board?, lastWeek?, lastTop? }
//                                      (the board for members; a preview else)
//                                      (signed out: classPreview(), the name,
//                                      starter, size and pack title only)
//   GET  ?class=1&admin=1              { totals, classes }  every class's numbers,
//                                      for StudyPack's admins (classStats)
//   GET  ?class=<id>&pack=1            { guide }    the class pack, for members
//   POST ?class=1 { name, displayName, packId? }    start a class -> { class }
//   POST ?class=<id>&join=1 { displayName }         join
//   POST ?class=<id>&leave=1                        leave
//   POST ?class=<id>&remove=<member>                the owner removes someone
//   POST ?class=<id>&delete=1                       the owner deletes it
//
// Boards show the name each student chose, never an email. In Upstash:
// studypack:class:<id> (the class), …:<id>:members (hash of user id ->
// { mid, name, joinedAt }), …:<id>:pack (the pack's guide), …:<id>:board
// (the board, cached briefly), …:<id>:places (yesterday's places, for the
// daily nudges below), studypack:classes:<user> (set of class ids).
import { randomBytes } from 'node:crypto'
import { sendJson } from './http.js'
import { isAdmin } from './referrals.js'
import { isDeployed, redisFromEnv } from './usageLimits.js'
import { CLASS_ID, cleanName, MAX_CLASS_NAME, rank, scoreWeek, weekRange } from '../src/lib/classBoard.js'

export const MAX_MEMBERS = 200
export const MAX_CLASSES = 10 // joined, per student
export const MAX_OWNED = 5
const BOARD_TTL_S = 60

export function classStoreFromEnv(env = process.env) {
  const redis = redisFromEnv(env)
  if (redis) return upstashClassStore(redis)
  return isDeployed(env) ? null : memoryClassStore()
}

export function upstashClassStore(redis) {
  const key = (id, part = '') => `studypack:class:${id}${part}`
  const mine = (user) => `studypack:classes:${user}`
  return {
    getClass: (id) => redis.get(key(id)),
    putClass: (c) => redis.set(key(c.id), c),
    async deleteClass(id) {
      await redis.del(key(id), key(id, ':members'), key(id, ':pack'), key(id, ':board'), key(id, ':places'))
    },
    members: async (id) => (await redis.hgetall(key(id, ':members'))) ?? {},
    memberCount: (id) => redis.hlen(key(id, ':members')),
    getMember: (id, user) => redis.hget(key(id, ':members'), user),
    async addMember(id, user, member) {
      await redis.hset(key(id, ':members'), { [user]: member })
      await redis.sadd(mine(user), id)
    },
    async removeMember(id, user) {
      await redis.hdel(key(id, ':members'), user)
      await redis.srem(mine(user), id)
    },
    userClasses: async (user) => (await redis.smembers(mine(user))) ?? [],
    // Every class id, for the admin numbers: a scan, as there's no index.
    async allClasses() {
      const ids = []
      let cursor = '0'
      do {
        const [next, keys] = await redis.scan(cursor, { match: 'studypack:class:*', count: 500 })
        for (const k of keys) {
          const id = k.slice('studypack:class:'.length)
          if (CLASS_ID.test(id)) ids.push(id)
        }
        cursor = String(next)
      } while (cursor !== '0')
      return ids
    },
    getPack: (id) => redis.get(key(id, ':pack')),
    setPack: (id, guide) => redis.set(key(id, ':pack'), guide),
    getBoard: (id) => redis.get(key(id, ':board')),
    setBoard: (id, board) => redis.set(key(id, ':board'), board, { ex: BOARD_TTL_S }),
    clearBoard: (id) => redis.del(key(id, ':board')),
    getPlaces: (id) => redis.get(key(id, ':places')),
    setPlaces: (id, places) => redis.set(key(id, ':places'), places, { ex: 8 * 24 * 60 * 60 }),
  }
}

export function memoryClassStore() {
  const classes = new Map()
  const members = new Map()
  const packs = new Map()
  const boards = new Map()
  const places = new Map()
  const joined = new Map()
  const list = (id) => members.get(id) ?? members.set(id, new Map()).get(id)
  const of = (user) => joined.get(user) ?? joined.set(user, new Set()).get(user)
  return {
    getClass: async (id) => classes.get(id) ?? null,
    putClass: async (c) => void classes.set(c.id, c),
    async deleteClass(id) {
      classes.delete(id)
      members.delete(id)
      packs.delete(id)
      boards.delete(id)
      places.delete(id)
    },
    members: async (id) => Object.fromEntries(list(id)),
    memberCount: async (id) => list(id).size,
    getMember: async (id, user) => list(id).get(user) ?? null,
    async addMember(id, user, member) {
      list(id).set(user, member)
      of(user).add(id)
    },
    async removeMember(id, user) {
      list(id).delete(user)
      of(user).delete(id)
    },
    userClasses: async (user) => [...of(user)],
    allClasses: async () => [...classes.keys()],
    getPack: async (id) => packs.get(id) ?? null,
    setPack: async (id, guide) => void packs.set(id, guide),
    getBoard: async (id) => {
      const saved = boards.get(id)
      return saved && Date.now() - saved.at < BOARD_TTL_S * 1000 ? saved.board : null
    },
    setBoard: async (id, board) => void boards.set(id, { board, at: Date.now() }),
    clearBoard: async (id) => void boards.delete(id),
    getPlaces: async (id) => places.get(id) ?? null,
    setPlaces: async (id, value) => void places.set(id, value),
  }
}

const newId = () => {
  const bytes = randomBytes(8)
  return Array.from(bytes, (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('')
}

// This week's and last week's tables, from every member's progress. Cached
// for a minute, so a class opening the board together reads progress once.
export async function buildBoard(store, library, c, now = Date.now()) {
  const cached = await store.getBoard(c.id)
  if (cached) return cached
  const members = Object.entries(await store.members(c.id))
  const thisWeek = weekRange(now)
  const lastWeek = weekRange(now, 1)
  const print = c.pack?.fingerprint ?? null
  const rows = await Promise.all(
    members.map(async ([user, m]) => {
      const progress = await library.getProgress(user).catch(() => null)
      return { user, mid: m.mid, name: m.name, now: scoreWeek(progress, thisWeek, print), last: scoreWeek(progress, lastWeek, print) }
    }),
  )
  const board = {
    week: { start: thisWeek.start, end: thisWeek.end },
    rows: rank(rows.map((r) => ({ user: r.user, mid: r.mid, name: r.name, ...r.now }))),
    last: rank(rows.map((r) => ({ user: r.user, name: r.name, points: r.last.points }))),
    at: now,
  }
  await store.setBoard(c.id, board)
  return board
}

// Last week's top (several if tied), or none if nobody scored.
const winners = (rows = []) => rows.filter((r) => r.place === 1 && r.points > 0).map((r) => ({ name: r.name, points: r.points }))
// Last week's first three places (more if tied, at most 6), for the winner picture.
const podium = (rows = []) => rows.filter((r) => r.place <= 3 && r.points > 0).slice(0, 6).map((r) => ({ place: r.place, name: r.name, points: r.points }))

const summary = (c, count) => ({ id: c.id, name: c.name, ownerName: c.ownerName, pack: c.pack ?? null, members: count, createdAt: c.createdAt })

// The numbers for StudyPack's admins (ReferralStats.jsx): each class, newest
// first, with how many joined, joined this week, and studied (scored any
// points) this week and last; and totals, counting each student once.
const MAX_STATS_CLASSES = 200
export async function classStats({ store, library, now = Date.now() }) {
  const week = weekRange(now)
  const found = (await Promise.all((await store.allClasses()).map((id) => store.getClass(id)))).filter(Boolean)
  found.sort((a, b) => b.createdAt - a.createdAt)
  const students = new Set()
  const activeNow = new Set()
  const activeLast = new Set()
  const classes = await Promise.all(
    found.slice(0, MAX_STATS_CLASSES).map(async (c) => {
      const members = await store.members(c.id)
      const board = await buildBoard(store, library, c, now)
      const nowIds = board.rows.filter((r) => r.points > 0).map((r) => r.user)
      const lastIds = board.last.filter((r) => r.points > 0).map((r) => r.user)
      Object.keys(members).forEach((u) => students.add(u))
      nowIds.forEach((u) => activeNow.add(u))
      lastIds.forEach((u) => activeLast.add(u))
      return {
        id: c.id,
        name: c.name,
        ownerName: c.ownerName,
        pack: c.pack?.title ?? '',
        createdAt: c.createdAt,
        members: Object.keys(members).length,
        joinedThisWeek: Object.values(members).filter((m) => m.joinedAt >= week.start).length,
        activeThisWeek: nowIds.length,
        activeLastWeek: lastIds.length,
        points: board.rows.reduce((sum, r) => sum + r.points, 0),
      }
    }),
  )
  return {
    week: { start: week.start, end: week.end },
    totals: {
      classes: found.length,
      newThisWeek: found.filter((c) => c.createdAt >= week.start).length,
      students: students.size,
      activeThisWeek: activeNow.size,
      activeLastWeek: activeLast.size,
    },
    classes,
  }
}

// What a class link shows before the student signs in, so they know what
// they're joining: no members, no board, no pack contents.
export async function classPreview(res, params, { store }) {
  if (!store) return sendJson(res, 503, { error: 'Classes aren’t available right now.' })
  const which = params.get('class')
  if (!CLASS_ID.test(which ?? '')) return sendJson(res, 400, { error: 'That class link isn’t right. Ask for it again.' })
  try {
    const c = await store.getClass(which)
    if (!c) return sendJson(res, 404, { error: 'That class doesn’t exist any more.' })
    const members = await store.memberCount(c.id)
    return sendJson(res, 200, { class: { id: c.id, name: c.name, ownerName: c.ownerName, members, pack: c.pack ? { title: c.pack.title } : null, isMember: false, isOwner: false } })
  } catch (err) {
    console.error('[classes] preview failed:', err)
    return sendJson(res, 500, { error: 'Couldn’t open the class. Please try again.' })
  }
}

export async function handleClasses(req, res, params, body, { store, library, user, env = process.env, now = Date.now() }) {
  if (!store) return sendJson(res, 503, { error: 'Classes aren’t available right now.' })
  const which = params.get('class')
  try {
    if (which === '1' || which === '') {
      if (req.method === 'GET' && params.has('admin')) {
        if (!isAdmin(user, env)) return sendJson(res, 403, { error: 'Only StudyPack’s admins can see this.' })
        return sendJson(res, 200, await classStats({ store, library, now }))
      }
      if (req.method === 'GET') return sendJson(res, 200, { classes: await myClasses(store, library, user, now) })
      if (req.method === 'POST') return await create(res, store, library, user, body, now)
      return sendJson(res, 405, { error: 'Method not allowed' })
    }
    if (!CLASS_ID.test(which ?? '')) return sendJson(res, 400, { error: 'That class link isn’t right. Ask for it again.' })
    const c = await store.getClass(which)
    if (!c) return sendJson(res, 404, { error: 'That class doesn’t exist any more.' })
    const member = await store.getMember(c.id, user.id)
    const isOwner = c.owner === user.id

    if (req.method === 'GET' && params.has('pack')) {
      if (!member) return sendJson(res, 403, { error: 'Join the class to get its pack.' })
      const guide = c.pack ? await store.getPack(c.id) : null
      return guide ? sendJson(res, 200, { guide }) : sendJson(res, 404, { error: 'This class has no pack.' })
    }
    if (req.method === 'GET') {
      const count = await store.memberCount(c.id)
      const info = { ...summary(c, count), isOwner, isMember: Boolean(member), myName: member?.name ?? '' }
      if (!member) return sendJson(res, 200, { class: info })
      const board = await buildBoard(store, library, c, now)
      return sendJson(res, 200, {
        class: info,
        week: board.week,
        board: board.rows.map(({ user: id, ...row }) => ({ ...row, me: id === user.id })),
        lastWeek: winners(board.last),
        lastTop: podium(board.last),
      })
    }
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' })

    if (params.has('join')) {
      const name = cleanName(body?.displayName)
      if (name.length < 2) return sendJson(res, 400, { error: 'Add the name your class knows you by.' })
      if (member) {
        await store.addMember(c.id, user.id, { ...member, name })
      } else {
        if ((await store.userClasses(user.id)).length >= MAX_CLASSES) return sendJson(res, 409, { error: `You can be in up to ${MAX_CLASSES} classes. Leave one first.` })
        if ((await store.memberCount(c.id)) >= MAX_MEMBERS) return sendJson(res, 409, { error: `This class is full (${MAX_MEMBERS} students).` })
        await store.addMember(c.id, user.id, { mid: newId(), name, joinedAt: now })
      }
      await store.clearBoard(c.id)
      return sendJson(res, 200, { ok: true })
    }
    if (params.has('leave')) {
      if (isOwner) return sendJson(res, 400, { error: 'You started this class. Delete it instead.' })
      await store.removeMember(c.id, user.id)
      await store.clearBoard(c.id)
      return sendJson(res, 200, { ok: true })
    }
    if (params.has('remove')) {
      if (!isOwner) return sendJson(res, 403, { error: 'Only the person who started the class can remove someone.' })
      const mid = params.get('remove')
      const found = Object.entries(await store.members(c.id)).find(([, m]) => m.mid === mid)
      if (!found) return sendJson(res, 404, { error: 'They’re not in this class.' })
      if (found[0] === user.id) return sendJson(res, 400, { error: 'You can’t remove yourself. Delete the class instead.' })
      await store.removeMember(c.id, found[0])
      await store.clearBoard(c.id)
      return sendJson(res, 200, { ok: true })
    }
    if (params.has('delete')) {
      if (!isOwner) return sendJson(res, 403, { error: 'Only the person who started the class can delete it.' })
      const everyone = Object.keys(await store.members(c.id))
      await Promise.all(everyone.map((id) => store.removeMember(c.id, id)))
      await store.deleteClass(c.id)
      return sendJson(res, 200, { ok: true })
    }
    return sendJson(res, 400, { error: 'Unknown request.' })
  } catch (err) {
    console.error('[classes] Store failed:', err.message)
    return sendJson(res, 503, { error: 'Classes aren’t available right now.' })
  }
}

// Each class with the student's place on this week's board.
async function myClasses(store, library, user, now) {
  const ids = await store.userClasses(user.id)
  const out = await Promise.all(
    ids.map(async (id) => {
      const c = await store.getClass(id)
      if (!c) return null
      const board = await buildBoard(store, library, c, now)
      const me = board.rows.find((r) => r.user === user.id)
      return { ...summary(c, board.rows.length), isOwner: c.owner === user.id, place: me?.place ?? null, points: me?.points ?? 0 }
    }),
  )
  return out.filter(Boolean).sort((a, b) => b.createdAt - a.createdAt)
}

async function create(res, store, library, user, body, now) {
  const name = cleanName(body?.name, MAX_CLASS_NAME)
  const displayName = cleanName(body?.displayName)
  if (name.length < 3) return sendJson(res, 400, { error: 'Name the class, e.g. EEE 207 · 300L.' })
  if (displayName.length < 2) return sendJson(res, 400, { error: 'Add the name your class knows you by.' })
  const ids = await store.userClasses(user.id)
  if (ids.length >= MAX_CLASSES) return sendJson(res, 409, { error: `You can be in up to ${MAX_CLASSES} classes. Leave one first.` })
  const owned = (await Promise.all(ids.map((id) => store.getClass(id)))).filter((c) => c?.owner === user.id).length
  if (owned >= MAX_OWNED) return sendJson(res, 409, { error: `You can start up to ${MAX_OWNED} classes.` })

  let pack = null
  let guide = null
  if (body?.packId) {
    const entry = typeof body.packId === 'string' && /^[\w-]{1,64}$/.test(body.packId) ? await library.get(user.id, body.packId) : null
    if (!entry) return sendJson(res, 404, { error: 'That pack isn’t in your synced library yet. Try again in a moment.' })
    guide = entry.guide
    pack = { title: entry.title || entry.topic || 'Study pack', course: entry.course ?? '', fingerprint: entry.fingerprint }
  }
  const c = { id: newId(), name, owner: user.id, ownerName: displayName, pack, createdAt: now }
  if (guide) await store.setPack(c.id, guide)
  await store.putClass(c)
  await store.addMember(c.id, user.id, { mid: newId(), name: displayName, joinedAt: now })
  return sendJson(res, 200, { class: summary(c, 1) })
}

// The daily nudge about a student's classes, for the study reminder
// (server/reminders.js), or null. `run` is a Map shared by one daily run, so
// each class's board is read, and its places saved, once.
//   Mondays: how last week ended ("Chiamaka came top…", "You came top…").
//   Other days: someone passed them since yesterday's run, or they're a few
//   points behind the next place up.
// kind is 'week', 'passed' or 'close', for the reminder to rank against its own.
export const CLOSE_POINTS = 25
export async function classNudge({ store, library, user, now = Date.now(), run = new Map() }) {
  if (!store) return null
  const ids = await store.userClasses(user).catch(() => [])
  const monday = weekRange(now).days[0] === new Date(now + 60 * 60 * 1000).toISOString().slice(0, 10)
  const found = []
  for (const id of ids) {
    if (!run.has(id)) run.set(id, loadForRun(store, library, id, now))
    const info = await run.get(id)
    if (!info) continue
    const { c, board, before } = info
    const url = '/#/class'
    if (monday) {
      const top = winners(board.last)
      const mine = board.last.find((r) => r.user === user)
      if (!top.length) continue
      if (mine?.place === 1 && mine.points > 0) {
        found.push({ kind: 'week', score: 0, title: `You came top in ${c.name} last week! 🏆`, body: `${mine.points} points. A new table starts today: keep your crown.`, url })
      } else {
        const who = top.map((w) => w.name).join(' & ')
        const body = mine?.points > 0 ? `You finished #${mine.place} of ${board.last.length}. A new table starts today: your chance to win it.` : 'A new table starts today: your chance to win it.'
        found.push({ kind: 'week', score: mine?.place ?? 99, title: `${who} came top in ${c.name} last week`, body, url })
      }
      continue
    }
    const me = board.rows.find((r) => r.user === user)
    if (!me) continue
    const above = board.rows.filter((r) => r.points > me.points).at(-1)
    if (!above) continue
    const gap = above.points - me.points
    const was = before?.[user]
    if (was && me.place > was) {
      // Who's now above them that wasn't before: the nearest one.
      const passer = board.rows.filter((r) => r.points > me.points && (before[r.user] ?? 999) >= was).at(-1)
      if (passer) {
        found.push({ kind: 'passed', score: gap, title: `${passer.name} passed you in ${c.name}`, body: `You’re #${me.place} now, ${gap} point${gap === 1 ? '' : 's'} behind ${above.name}. A short session gets you back.`, url })
        continue
      }
    }
    if (gap <= CLOSE_POINTS) {
      found.push({ kind: 'close', score: gap, title: `${gap} point${gap === 1 ? '' : 's'} behind ${above.name} in ${c.name}`, body: `You’re #${me.place}. One focus session or a quick quiz puts you ahead.`, url })
    }
  }
  const order = { week: 0, passed: 1, close: 2 }
  found.sort((a, b) => order[a.kind] - order[b.kind] || a.score - b.score)
  if (!found.length) return null
  const { score: _score, ...nudge } = found[0]
  return nudge
}

// A class's board for a daily run, with the places saved at the last run,
// then today's places saved for tomorrow.
async function loadForRun(store, library, id, now) {
  const c = await store.getClass(id)
  if (!c) return null
  await store.clearBoard(id)
  const board = await buildBoard(store, library, c, now)
  const saved = await store.getPlaces(id)
  const week = weekRange(now).start
  // Places from another week don't compare: the table started again.
  const before = saved && saved.week === week ? saved.places : null
  await store.setPlaces(id, { week, at: now, places: Object.fromEntries(board.rows.map((r) => [r.user, r.place])) })
  return { c, board, before }
}
