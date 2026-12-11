// "Get started": a short checklist on the home screen for students who are
// new to StudyPack (src/components/GettingStarted.jsx). It starts the first
// time we see a signed-in student with no packs and no study time, so
// students who were here before never see it, and goes away when every step
// is done, when they close it, or after two weeks.
//
// Stored on the device: studypack.get-started.v1 = { start, hidden, solve }.

export const KEY = 'studypack.get-started.v1'
export const SHOW_DAYS = 14
const DAY = 24 * 60 * 60 * 1000

export function readStart(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(KEY) ?? 'null')
    return value && typeof value === 'object' ? value : null
  } catch {
    return null
  }
}

export function saveStart(state, storage = globalThis.localStorage) {
  try {
    storage?.setItem(KEY, JSON.stringify(state))
  } catch {
    // Storage blocked: the checklist just doesn't remember.
  }
  return state
}

// The steps, in order, each { id, done }.
export function steps({ packs = 0, xp = 0, solve = false, inClass = false }) {
  return [
    { id: 'pack', done: packs > 0 },
    { id: 'study', done: xp > 0 },
    { id: 'solve', done: Boolean(solve) },
    { id: 'class', done: Boolean(inClass) },
  ]
}

// What to do now: { state, show }. `state` is what should be stored (it may
// have just started).
export function checklist(state, { signedIn, packs = 0, xp = 0, now = Date.now() }) {
  if (!state) {
    if (!signedIn || packs > 0 || xp > 0) return { state: null, show: false }
    return { state: { start: now }, show: true }
  }
  const show = signedIn && !state.hidden && now - state.start < SHOW_DAYS * DAY
  return { state, show }
}
