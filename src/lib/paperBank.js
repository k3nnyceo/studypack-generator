// The past-paper bank on the device: finding, opening, sharing and reporting
// solved past papers (server/paperBank.js, through /api/library?bank=1).
// cleanCourse and cleanYear are shared with the server, so both tidy codes
// the same way.

// "eee207", "EEE-207", " eee 207 " -> "EEE 207". Other text is tidied.
export function cleanCourse(value) {
  const text = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  const code = text.match(/^([A-Za-z]{2,4})\s*[-_/.]?\s*(\d{3}[A-Za-z]?)\b/)
  if (code) return `${code[1].toUpperCase()} ${code[2].toUpperCase()}`
  return text.toUpperCase().slice(0, 40)
}

// "2022/2023", "2023" or "" (the session or year is optional).
export function cleanYear(value) {
  const text = String(value ?? '')
    .slice(0, 20)
    .replace(/\s+/g, '')
  const m = text.match(/^((?:19|20)\d{2})(?:[/-]((?:19|20)\d{2}))?$/)
  return m ? (m[2] ? `${m[1]}/${m[2]}` : m[1]) : ''
}

// Suggestions for the university box; students can type any other.
export const UNIVERSITIES = [
  'Ahmadu Bello University',
  'Babcock University',
  'Bayero University Kano',
  'Covenant University',
  'Federal University of Technology Akure',
  'Federal University of Technology Minna',
  'Federal University of Technology Owerri',
  'Lagos State University',
  'Ladoke Akintola University of Technology',
  'Nnamdi Azikiwe University',
  'Obafemi Awolowo University',
  'Olabisi Onabanjo University',
  'Rivers State University',
  'University of Abuja',
  'University of Benin',
  'University of Calabar',
  'University of Ibadan',
  'University of Ilorin',
  'University of Jos',
  'University of Lagos',
  'University of Nigeria, Nsukka',
  'University of Port Harcourt',
  'University of Uyo',
  'Yaba College of Technology',
]

export const REPORT_REASONS = [
  { id: 'wrong', label: 'An answer is wrong' },
  { id: 'unreadable', label: 'Questions are missing or garbled' },
  { id: 'not-a-paper', label: 'It isn’t a real past paper' },
  { id: 'personal', label: 'It has someone’s personal details' },
]

async function call(query, options = {}) {
  let res
  try {
    res = await fetch(`/api/library?bank=1${query}`, { cache: 'no-store', ...options })
  } catch {
    throw new Error('Couldn’t reach StudyPack. Check your connection and try again.')
  }
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) throw Object.assign(new Error(data?.error || `Something went wrong (${res.status}). Please try again.`), { status: res.status })
  return data
}

const post = (query, body) => call(query, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

// { papers, courses, universities }: the newest papers and every course.
export const browseBank = () => call('')
// { papers } for one course, optionally at one university.
export const findPapers = (course, university = '') =>
  call(`&course=${encodeURIComponent(cleanCourse(course))}${university ? `&university=${encodeURIComponent(university)}` : ''}`)
export const fetchPaper = async (id) => (await call(`&id=${encodeURIComponent(id)}`)).paper
// -> { id, existing }
export const sharePaper = (paper) => post('', { paper })
export const reportPaper = (id, reason) => post(`&report=${encodeURIComponent(id)}`, { reason })
// Ask for a course the bank hasn't got -> { asked } (how many students have).
export const askForPaper = (course, university = '') => post('&ask=1', { course: cleanCourse(course), university })
export const moderation = () => call('&admin=1')
export const setPaperHidden = (id, hidden) => post(`&${hidden ? 'hide' : 'show'}=${encodeURIComponent(id)}`, {})

const PAPER_ID = /^[a-z0-9]{6,24}$/
export const paperUrl = (id, ref = 'paper') => `${window.location.origin}/?paper=${id}&ref=${ref}`

// A ?paper=<id> link: taken out of the address and returned, once.
export function takePaperParam() {
  const url = new URL(window.location.href)
  const id = url.searchParams.get('paper')
  // A shared score (src/lib/shareLinks.js paperScoreShare) is only for the link's preview.
  const score = ['score', 'of', 'c'].filter((p) => url.searchParams.has(p))
  if (id === null && !score.length) return null
  for (const p of ['paper', ...score]) url.searchParams.delete(p)
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
  return id !== null && PAPER_ID.test(id) ? id : null
}

// The university this student shares under, remembered on this device.
const UNI_KEY = 'studypack.university.v1'
export function savedUniversity() {
  try {
    return localStorage.getItem(UNI_KEY) ?? ''
  } catch {
    return ''
  }
}
export function rememberUniversity(name) {
  try {
    localStorage.setItem(UNI_KEY, name)
  } catch {
    // Storage blocked: they type it again next time.
  }
}

// Courses this student asked for, remembered on this device.
const ASKED_KEY = 'studypack.bank-asked.v1'
export function askedBefore(course) {
  try {
    return JSON.parse(localStorage.getItem(ASKED_KEY) ?? '[]').includes(cleanCourse(course))
  } catch {
    return false
  }
}
export function askedCourses() {
  try {
    return JSON.parse(localStorage.getItem(ASKED_KEY) ?? '[]')
  } catch {
    return []
  }
}
export function forgetAsked(course) {
  try {
    localStorage.setItem(ASKED_KEY, JSON.stringify(askedCourses().filter((c) => c !== cleanCourse(course))))
  } catch {
    // Storage blocked.
  }
}
export function rememberAsked(course) {
  try {
    const list = JSON.parse(localStorage.getItem(ASKED_KEY) ?? '[]').filter((c) => c !== cleanCourse(course))
    localStorage.setItem(ASKED_KEY, JSON.stringify([cleanCourse(course), ...list].slice(0, 50)))
  } catch {
    // Storage blocked: the button shows again next time; the server counts them once anyway.
  }
}
