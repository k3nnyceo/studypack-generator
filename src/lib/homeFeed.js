// The signed-in home screen (src/components/HomeFeed.jsx): a greeting in Lagos
// time, rows of packs and practice papers, and small cards a student can close.

const HIDDEN_KEY = 'studypack.home-hidden.v1'

// "Good morning" / "Good afternoon" / "Good evening", by the hour in Lagos.
export function greeting(now = new Date()) {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Africa/Lagos' }).format(now)) % 24
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export const firstName = (user) => (user?.name ?? '').trim().split(/\s+/)[0] ?? ''

// 'MTH 101' -> 100, 'EEE 207' -> 200; null when there's no course number.
export function levelOf(course) {
  const digit = /\b[A-Z]{2,4}\s?([1-9])\d{2}\b/.exec(String(course ?? '').toUpperCase())?.[1]
  return digit ? Number(digit) * 100 : null
}

// The levels the papers cover, lowest first.
export const levelsIn = (papers) => [...new Set(papers.map((p) => levelOf(p.course)).filter(Boolean))].sort((a, b) => a - b)

// The level to show first: the one most of this student's packs are at, if the
// bank has papers for it, else the lowest the bank has.
export function defaultLevel(entries, papers) {
  const levels = levelsIn(papers)
  if (!levels.length) return null
  const counts = new Map()
  for (const e of entries) {
    const level = levelOf(e.course)
    if (level && levels.includes(level)) counts.set(level, (counts.get(level) ?? 0) + 1)
  }
  const mine = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0]
  return mine ?? levels[0]
}

// Practice papers at a level, by course code.
export const papersAt = (papers, level) =>
  papers.filter((p) => p.practice && (!level || levelOf(p.course) === level)).sort((a, b) => a.course.localeCompare(b.course))

// The course code in a course name or pack title: 'GST 111 — Communication' -> 'GST 111'.
export function courseCode(...texts) {
  for (const t of texts) {
    const m = /\b([A-Z]{2,4})\s?(\d{3})\b/.exec(String(t ?? '').toUpperCase())
    if (m) return `${m[1]} ${m[2]}`
  }
  return ''
}

// A pack title without the course code in front: 'GST 111 — Communication' -> 'Communication'.
export const withoutCode = (title) => String(title ?? '').replace(/^\s*[A-Z]{2,4}\s?\d{3}\s*[—–:-]\s*/i, '') || String(title ?? '')

// A course's cover colours, the same every time for the same subject.
const COVERS = [
  ['#7440df', '#4c2a9e'],
  ['#0f9f6e', '#0b6b4b'],
  ['#e0731b', '#a34d0c'],
  ['#2b7bd6', '#1b4f91'],
  ['#d23f74', '#8f2450'],
  ['#0e8f9c', '#0a5e67'],
  ['#e39a12', '#a85f05'],
  ['#5b5bd6', '#3a3a99'],
]
export function coverColors(course) {
  const subject = /^[A-Z]{2,4}/.exec(String(course ?? '').toUpperCase())?.[0] ?? String(course ?? '')
  let h = 0
  for (const c of subject) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return COVERS[h % COVERS.length]
}

// A cover's background: the course colours, lit from the top-left corner.
// `shadow` adds a glow underneath in the cover's own colour.
export function coverStyle(from, to, { shadow = true } = {}) {
  return {
    backgroundImage: `radial-gradient(120% 85% at 0% 0%, rgb(255 255 255 / 0.3), transparent 55%), linear-gradient(150deg, color-mix(in srgb, ${from} 80%, white), ${from} 40%, ${to})`,
    ...(shadow && { boxShadow: `0 12px 24px -12px ${to}, 0 2px 6px -2px rgb(0 0 0 / 0.2)` }),
  }
}

// The glow at the top of the page while a pack is open, in its course's
// colour: { wash, washDark } for the --wash / --wash-dark CSS variables.
export function courseWash(course) {
  const [from] = coverColors(course)
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(from.slice(i, i + 2), 16))
  return { wash: `rgb(${r} ${g} ${b} / 0.3)`, washDark: `rgb(${r} ${g} ${b} / 0.3)` }
}

// Small cards the student closed on this device (ids).
export function readHidden(storage = globalThis.localStorage) {
  try {
    const list = JSON.parse(storage?.getItem(HIDDEN_KEY) ?? '[]')
    return Array.isArray(list) ? list.filter((id) => typeof id === 'string') : []
  } catch {
    return []
  }
}

export function hide(id, storage = globalThis.localStorage) {
  const next = [...new Set([...readHidden(storage), id])]
  try {
    storage?.setItem(HIDDEN_KEY, JSON.stringify(next))
  } catch {
    // Private mode: it comes back next visit.
  }
  return next
}
