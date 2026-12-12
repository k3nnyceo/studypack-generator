import { useEffect, useState } from 'react'

// Sharing StudyPack on X and WhatsApp: links to a Pack library pack
// (/?pack=<id>, opened by App.jsx), the share addresses for X and WhatsApp,
// and the message for sharing a quiz score. Links carry the student's invite
// code (?ref=i-…), so a friend who joins and pays through a share earns them
// free days (server/invites.js); signed out, they carry `fallbackRef`.

const PACK_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

// The home page, or a pack in the Pack library, with a ref.
export function shareUrl({ origin = window.location.origin, packId = null, ref = null } = {}) {
  const url = new URL('/', origin)
  if (packId) url.searchParams.set('pack', packId)
  if (ref) url.searchParams.set('ref', ref)
  return url.href
}

// A streak to show off (the Today screen): the home page with the streak,
// level and hours in the link, so its preview on X and WhatsApp is a picture
// of them (server/packPage.js, server/shareCard.js). Nothing personal in it.
export function streakUrl({ origin = window.location.origin, streak, level, hours = 0, ref = null }) {
  const url = new URL('/', origin)
  url.searchParams.set('streak', String(streak))
  url.searchParams.set('level', String(level))
  if (hours > 0) url.searchParams.set('h', String(Math.floor(hours)))
  if (ref) url.searchParams.set('ref', ref)
  return url.href
}

export const streakMessage = ({ streak, level }) =>
  `${streak} days in a row studying on StudyPack 🔥${level > 1 ? ` Level ${level} so far.` : ''} It turns my lecture notes into study guides, flashcards and quizzes:`

// The streak in a shared link, checked: { streak, level, hours } or null.
export function readStreakParams(params) {
  const int = (name, max) => {
    const value = Number(params.get(name))
    return Number.isInteger(value) && value >= 0 && value <= max ? value : null
  }
  const streak = int('streak', 3650)
  const level = int('level', 999)
  if (!streak || !level) return null
  return { streak, level, hours: int('h', 99999) ?? 0 }
}

// X's "compose a post" page with the text and link filled in. Spaces are
// %20, not "+", which WhatsApp would show as plus signs.
export const xShareUrl = (text, url) => `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`

// WhatsApp's share page (the app on phones); the link goes in the text.
export const whatsappShareUrl = (text, url) => `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`

// A short name for a pack in a message: its course code if it has one
// ("MTH 101"), else its course or title, cut to fit a post.
export function packLabel({ course, title } = {}) {
  const code = /\b([A-Z]{2,4}) ?(\d{3}[A-Z]?)\b/.exec(`${course || ''} ${title || ''}`)
  if (code) return `${code[1]} ${code[2]}`
  const name = (course || '').trim() || (title || '').trim() || 'my lecture'
  return name.length > 48 ? `${name.slice(0, 45).trimEnd()}…` : name
}

// What a student posts after a quiz. A good score is shown off; a low one
// isn't, but the pack still gets shared.
export function scoreMessage({ correct, total, label }) {
  const percent = total ? Math.round((correct / total) * 100) : 0
  if (percent >= 60) {
    const cheer = percent === 100 ? '💯' : percent >= 80 ? '🔥' : '💪'
    return `I scored ${correct}/${total} on the ${label} quiz on StudyPack ${cheer} It turns lecture notes into study guides, flashcards and quizzes. Try it free:`
  }
  return `Studying ${label} with StudyPack: it turns lecture notes into study guides, flashcards and quizzes. Try it free:`
}

// A past-paper score to show off (the paper page, once every answer is marked
// "Got it" or "Missed it"): the score and course code ride in the link, so its
// preview on X and WhatsApp is a picture of them (server/packPage.js,
// server/shareCard.js), and a bank paper's link opens that paper. Nothing
// personal in it. A low score isn't shown off: the paper is shared plainly.
const COURSE_CODE = /^[A-Z]{2,4} \d{3}$/
const PAPER_ID = /^[a-z0-9]{6,24}$/
export function paperScoreShare({ origin = window.location.origin, got, of, course = '', practice = false, paperId = null, ref = null }) {
  const what = `${COURSE_CODE.test(course) ? `${course} ` : ''}${practice ? 'practice questions' : 'past questions'}`
  const url = new URL('/', origin)
  const good = of > 0 && got / of >= 0.5
  if (good) {
    url.searchParams.set('score', String(got))
    url.searchParams.set('of', String(of))
    if (COURSE_CODE.test(course)) url.searchParams.set('c', course)
  }
  if (paperId && PAPER_ID.test(paperId)) url.searchParams.set('paper', paperId)
  if (ref) url.searchParams.set('ref', ref)
  const cheer = got === of ? '💯' : got / of >= 0.8 ? '🔥' : '💪'
  const text = good
    ? `I got ${got}/${of} on ${what} on StudyPack ${cheer} Every question has a worked answer. Try it free:`
    : `Practising ${what} on StudyPack: every question has a worked answer. Try it free:`
  return { text, url: url.href }
}

// The score in a shared link, checked: { got, of, course } or null.
export function readScoreParams(params) {
  const of = Number(params.get('of'))
  const got = Number(params.get('score'))
  if (!params.has('score') || !Number.isInteger(of) || of < 1 || of > 200 || !Number.isInteger(got) || got < 0 || got > of) return null
  const course = params.get('c') ?? ''
  return { got, of, course: COURSE_CODE.test(course) ? course : '' }
}

export const packMessage = ({ label }) => `Free ${label} study pack on StudyPack: summaries, worked examples, flashcards and a quiz 📚`

// The ?pack= this page was opened with (once per load), removed from the
// address so a reload or a shared screenshot doesn't repeat it.
export function takePackParam() {
  const url = new URL(window.location.href)
  const id = url.searchParams.get('pack')
  if (id === null) return null
  url.searchParams.delete('pack')
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
  return PACK_ID.test(id) ? id : null
}

// The signed-in student's invite code, fetched once per sign-in; null when
// signed out or unavailable (shares then use a plain ref).
let inviteCodePromise = null
let inviteCodeUser = null
export function useInviteCode(userId) {
  const [found, setFound] = useState({ userId: null, code: null })
  useEffect(() => {
    if (!userId) return
    if (inviteCodeUser !== userId) {
      inviteCodeUser = userId
      inviteCodePromise = fetch('/api/referrals?mine=1', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => data?.code ?? null)
        .catch(() => null)
    }
    let alive = true
    inviteCodePromise.then((code) => alive && setFound({ userId, code }))
    return () => {
      alive = false
    }
  }, [userId])
  // Only the current account's code: signed out (or switched), none.
  return userId && found.userId === userId ? found.code : null
}
