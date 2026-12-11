// "Pick up where you left off" on the home screen (src/components/HomeFeed.jsx).
// This device remembers the last pack or paper the student opened (and which
// screen of a pack), plus which answers they've checked in each paper, so a
// paper opens where they stopped.

const LAST_KEY = 'studypack.resume.v1'
const CHECKED_KEY = 'studypack.paper-progress.v1'
const MAX_PAPERS = 30

export const PACK_VIEWS = { guide: 'Study guide', flashcards: 'Flashcards', quiz: 'Quiz', theory: 'Theory questions', map: 'Mind map' }

function read(key, fallback, storage) {
  try {
    const value = JSON.parse(storage?.getItem(key) ?? 'null')
    return value && typeof value === 'object' ? value : fallback
  } catch {
    return fallback
  }
}

function write(key, value, storage) {
  try {
    storage?.setItem(key, JSON.stringify(value))
  } catch {
    // Private mode or full: the card just doesn't show next time.
  }
}

// The key a paper's progress is kept under: a bank paper and the student's
// saved copy of it share one, so ticking answers in either counts for both.
export const paperKey = (paper) => (paper.bankId || paper.fromBank ? `bank:${paper.bankId || paper.id}` : `own:${paper.id}`)

export function readLast(storage = globalThis.localStorage) {
  const last = read(LAST_KEY, null, storage)
  return last && (last.kind === 'pack' || last.kind === 'paper') && typeof last.id === 'string' ? last : null
}

// `entry` is the library entry; its fingerprint finds the same pack on another
// device even where it was saved under a different id.
export function rememberPack(entry, view, storage = globalThis.localStorage, now = Date.now()) {
  if (!entry?.id || !PACK_VIEWS[view]) return
  const last = readLast(storage)
  if (last?.kind === 'pack' && last.id === entry.id && last.view === view) return // already noted: a newer pick elsewhere isn't overwritten
  write(LAST_KEY, { kind: 'pack', id: entry.id, fingerprint: entry.fingerprint ?? '', view, at: now }, storage)
}

// `paper`: { key, title, course, total, practice }; `key` is from paperKey.
export function rememberPaper({ key, title, course, total, practice }, storage = globalThis.localStorage, now = Date.now()) {
  write(LAST_KEY, { kind: 'paper', id: key, title: String(title ?? '').slice(0, 120), course: String(course ?? '').slice(0, 20), total, practice: Boolean(practice), at: now }, storage)
}

export function readChecked(key, storage = globalThis.localStorage) {
  const list = read(CHECKED_KEY, {}, storage)[key]?.checked
  return new Set(Array.isArray(list) ? list.filter(Number.isInteger) : [])
}

// Keeps the 30 papers touched most recently. Nothing is written when the list
// hasn't changed: progress syncs across devices with the newest list winning,
// so merely opening a paper (before this device has synced) mustn't count as
// a newer, emptier list.
export function saveChecked(key, checked, storage = globalThis.localStorage, now = Date.now()) {
  const all = read(CHECKED_KEY, {}, storage)
  const list = [...checked].sort((a, b) => a - b)
  const before = Array.isArray(all[key]?.checked) ? all[key].checked : []
  if (before.length === list.length && before.every((n, i) => n === list[i])) return
  all[key] = { checked: list, at: now }
  const kept = Object.entries(all)
    .sort(([, a], [, b]) => (b.at ?? 0) - (a.at ?? 0))
    .slice(0, MAX_PAPERS)
  write(CHECKED_KEY, Object.fromEntries(kept), storage)
}

// What the home card shows, or null when there's nothing to go back to: the
// pack was deleted, a saved paper was deleted, or every answer is checked.
// `ownPapers` are the student's solved papers (src/lib/pastQuestions.js).
export function resumeItem(last, { entries = [], ownPapers = [], storage = globalThis.localStorage } = {}) {
  if (!last) return null
  if (last.kind === 'pack') {
    const entry = entries.find((e) => e.id === last.id) ?? (last.fingerprint ? entries.find((e) => e.fingerprint === last.fingerprint) : null)
    return entry ? { kind: 'pack', entry, view: last.view, where: PACK_VIEWS[last.view] } : null
  }
  const [source, id] = last.id.split(/:(.*)/s)
  if (source === 'own' && !ownPapers.some((p) => p.id === id)) return null
  const total = Number(last.total) || 0
  const done = readChecked(last.id, storage).size
  if (total && done >= total) return null
  return { kind: 'paper', source, id, title: last.title, course: last.course, practice: last.practice, total, done }
}
