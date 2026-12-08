// Class leaderboards on the device (server/classes.js, through
// /api/library?class=…): starting and joining classes, the weekly board, the
// class pack, and ?class=<id> invite links.
import { CLASS_ID } from './classBoard.js'

async function call(query, options = {}) {
  let res
  try {
    res = await fetch(`/api/library?class=${query}`, { cache: 'no-store', ...options })
  } catch {
    throw new Error('Couldn’t reach StudyPack. Check your connection and try again.')
  }
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) throw Object.assign(new Error(data?.error || `Something went wrong (${res.status}). Please try again.`), { status: res.status })
  return data
}
const post = (query, body = {}) => call(query, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

// [{ id, name, ownerName, pack, members, isOwner, place, points }]
export const myClasses = async () => (await call('1')).classes
// { class: { …, isOwner, isMember, myName }, board?, week?, lastWeek? }
export const openClass = (id) => call(encodeURIComponent(id))
// For admins: { week, totals, classes } (server/classes.js classStats).
export const classStats = () => call('1&admin=1')
export const classPack = async (id) => (await call(`${encodeURIComponent(id)}&pack=1`)).guide
export const startClass = async ({ name, displayName, packId }) => (await post('1', { name, displayName, packId: packId || undefined })).class
export const joinClass = (id, displayName) => post(`${encodeURIComponent(id)}&join=1`, { displayName })
export const leaveClass = (id) => post(`${encodeURIComponent(id)}&leave=1`)
export const removeMember = (id, mid) => post(`${encodeURIComponent(id)}&remove=${encodeURIComponent(mid)}`)
export const deleteClass = (id) => post(`${encodeURIComponent(id)}&delete=1`)

export const classUrl = (id) => `${window.location.origin}/?class=${id}&ref=class`
export const inviteText = (name) => `Join our StudyPack class “${name}”: see who studies most this week. Focus time, quizzes and flashcards all earn points.`

// A nudge for the class starter to share the link again (ClassBoard.jsx), or
// null. Early in a new week, with last week's result to post; while it's only
// them; and while the class is still small. `text` is the message to share
// (the link goes after it). One a week at most: see nudgeDismissed.
// The message posted with last week's result (and its picture).
export const winnerText = (name, lastWeek) =>
  `🏆 Last week in ${name}: ${lastWeek.map((w) => w.name).join(' & ')} came top with ${lastWeek[0].points} points. The table is back to zero, so anyone can win this week. Join here:`
const NEW_WEEK_DAYS = 3
const SMALL_CLASS = 30
export function shareNudge({ name, members, lastWeek = [], week, now = Date.now() }) {
  if (week && lastWeek.length > 0 && now - week.start < NEW_WEEK_DAYS * 24 * 60 * 60 * 1000) {
    const top = lastWeek.map((w) => w.name).join(' & ')
    return {
      kind: 'week',
      title: 'New week: post last week’s result',
      body: `${top} came top last week. Post the picture on your status, or the message in the class group.`,
      text: winnerText(name, lastWeek),
    }
  }
  if (members <= 1) {
    return {
      kind: 'alone',
      title: 'It’s just you so far',
      body: 'Drop the link in your class WhatsApp group so classmates can join.',
      text: inviteText(name),
    }
  }
  if (members < SMALL_CLASS) {
    return {
      kind: 'grow',
      title: `${members} joined. Share again to reach the rest`,
      body: 'Most people miss the first message. A second post in the class group usually brings in more.',
      text: `${members} of us have joined the ${name} leaderboard on StudyPack. Focus time, quizzes and flashcards all earn points, and it’s free. Join here:`,
    }
  }
  return null
}

// Dismissed nudges, per class, until the next week starts.
const NUDGE_KEY = 'studypack.classNudge.v1'
function readNudges() {
  try {
    const saved = JSON.parse(localStorage.getItem(NUDGE_KEY) ?? '{}')
    return saved && typeof saved === 'object' ? saved : {}
  } catch {
    return {}
  }
}
export const nudgeDismissed = (classId, week) => Boolean(week) && readNudges()[classId] === week.start
export function dismissNudge(classId, week) {
  try {
    localStorage.setItem(NUDGE_KEY, JSON.stringify({ ...readNudges(), [classId]: week?.start ?? 0 }))
  } catch {
    // Storage blocked: it shows again next time.
  }
}

// A ?class=<id> link: taken out of the address and returned, once. It's also
// kept on the device for a while, because a phone often reloads the tab while
// the student is away in their email app getting the sign-in code; then
// pendingClass() still knows which class they came for.
const INVITE_KEY = 'studypack.classInvite.v1'
const INVITE_FOR_MS = 12 * 60 * 60 * 1000
export function takeClassParam() {
  const url = new URL(window.location.href)
  const id = url.searchParams.get('class')
  if (id === null) return null
  url.searchParams.delete('class')
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
  if (!CLASS_ID.test(id)) return null
  try {
    localStorage.setItem(INVITE_KEY, JSON.stringify({ id, at: Date.now() }))
  } catch {
    // Storage blocked: the link still works until a reload.
  }
  return id
}
export function pendingClass(now = Date.now()) {
  try {
    const { id, at } = JSON.parse(localStorage.getItem(INVITE_KEY) ?? 'null') ?? {}
    return CLASS_ID.test(id ?? '') && now - at < INVITE_FOR_MS ? id : null
  } catch {
    return null
  }
}
// Once the signed-in student has seen the class, the invite is done with.
export function clearPendingClass() {
  try {
    localStorage.removeItem(INVITE_KEY)
  } catch {
    // Nothing to clear.
  }
}

// The name each account goes by on boards, remembered on this device.
const NAME_KEY = 'studypack.className.v1'
function readNames() {
  try {
    const names = JSON.parse(localStorage.getItem(NAME_KEY) ?? '{}')
    return names && typeof names === 'object' ? names : {}
  } catch {
    return {}
  }
}
export const savedName = (userId, fallback = '') => readNames()[userId] ?? fallback
export function rememberName(userId, name) {
  try {
    localStorage.setItem(NAME_KEY, JSON.stringify({ ...readNames(), [userId]: name }))
  } catch {
    // Storage blocked: they type it again next time.
  }
}
