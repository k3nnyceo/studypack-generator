// Pack library search (src/components/PackLibrary.jsx). Students type course
// codes every way ("CHM101", "chm 101", "CHEM 101"), so a search is split into
// words, letters and digits apart, and common names map to the code letters.
// When nothing matches, nearPacks() finds the closest packs to suggest.
import { departmentOf } from './departments.js'

const ALIASES = {
  chem: 'chm',
  bio: 'bio',
  phys: 'phy',
  math: 'mth',
  maths: 'mth',
  mat: 'mth',
  stat: 'sta',
  stats: 'sta',
  comp: 'csc',
  cs: 'csc',
  econ: 'eco',
  gns: 'gst',
  ges: 'gst',
}

const norm = (s = '') =>
  s
    .toLowerCase()
    .replace(/([a-z])(\d)/g, '$1 $2')
    .replace(/(\d)([a-z])/g, '$1 $2')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

// "CHEM101 waves" -> ['chm', '101', 'waves']
export function searchWords(query) {
  return norm(query)
    .split(' ')
    .filter(Boolean)
    .map((w) => ALIASES[w] ?? w)
}

const haystack = (p) => ` ${norm([p.title, p.course, p.topic, departmentOf(p.course)].filter(Boolean).join(' '))} `

// A pack matches when every word is in its title, course, topic or department.
// Letters match the start of a word ("chem" finds Chemistry); numbers must be
// whole ("101" doesn't find 1101).
export function matchPacks(packs, query) {
  const words = searchWords(query)
  if (!words.length) return packs
  return packs.filter((p) => {
    const hay = haystack(p)
    return words.every((w) => (/^\d+$/.test(w) ? hay.includes(` ${w} `) : hay.includes(` ${w}`)))
  })
}

// Letters and number of a course code: "CHM 101 General Chemistry" -> ['chm', '101'].
function codeParts(course = '') {
  const m = course.match(/^([A-Za-z]{2,4})\s?(\d{3,4})\b/)
  return m ? [m[1].toLowerCase(), m[2]] : [null, null]
}

// One letter added, dropped or changed ("chn" ~ "chm", "phys" ~ "phy").
function oneOff(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false
  let i = 0
  let j = 0
  let edits = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++
      j++
      continue
    }
    if (++edits > 1) return false
    if (a.length > b.length) i++
    else if (b.length > a.length) j++
    else {
      i++
      j++
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1
}

// One pack per course, so a list of suggestions doesn't repeat a course.
function onePerCourse(packs, limit) {
  const seen = new Set()
  const out = []
  for (const p of packs) {
    const key = (codeParts(p.course)[0] ? codeParts(p.course).join(' ') : p.course || p.id).toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(p)
    if (out.length === limit) break
  }
  return out
}

// The closest packs to a search that found nothing: same subject letters,
// same course number or level, a near-miss on the letters, or a topic word
// that starts the same way. Best first, verified before shared, one per course.
export function nearPacks(packs, query, limit = 3) {
  const words = searchWords(query)
  if (!words.length) return []
  const letters = words.filter((w) => /^[a-z]+$/.test(w))
  const numbers = words.filter((w) => /^\d+$/.test(w))
  const scored = packs.map((p) => {
    const [code, num] = codeParts(p.course)
    const hayWords = haystack(p).trim().split(' ')
    let score = 0
    for (const w of letters) {
      if (code && w === code) score += 3
      else if (code && w.length <= 4 && oneOff(w, code)) score += 1
      else if (w.length >= 4 && hayWords.some((h) => h.length >= 4 && h.slice(0, 4) === w.slice(0, 4))) score += 2
    }
    for (const n of numbers) {
      if (num && n === num) score += 2
      else if (num && n[0] === num[0] && n.length === num.length) score += 1
    }
    return { p, score }
  })
  const best = scored
    .filter((s) => s.score >= 2)
    .sort((a, b) => b.score - a.score || Number(b.p.verified) - Number(a.p.verified) || (b.p.sharedAt ?? 0) - (a.p.sharedAt ?? 0))
    .map((s) => s.p)
  return onePerCourse(best, limit)
}

// Packs to show when there's nothing close: verified first, newest first, one
// per course, and one per department before a second from any.
export function popularPacks(packs, limit = 4) {
  const courses = onePerCourse(
    [...packs].sort((a, b) => Number(b.verified) - Number(a.verified) || (b.sharedAt ?? 0) - (a.sharedAt ?? 0)),
    Infinity,
  )
  const seen = new Set()
  const first = []
  const rest = []
  for (const p of courses) {
    const department = departmentOf(p.course)
    if (seen.has(department)) rest.push(p)
    else {
      seen.add(department)
      first.push(p)
    }
  }
  return [...first, ...rest].slice(0, limit)
}
