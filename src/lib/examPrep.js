// Exam prep (src/components/ExamPrep.jsx): timed practice for JAMB, WAEC and
// Post-UTME from StudyPack's own questions (examQuestions.js). Works signed
// out. The mock being sat and the last results stay on this device.
import { EXAM_QUESTIONS } from './examQuestions.js'
import { shuffled } from './flashcards.js'

export const SUBJECTS = {
  english: 'Use of English',
  mathematics: 'Mathematics',
  physics: 'Physics',
  chemistry: 'Chemistry',
  biology: 'Biology',
  economics: 'Economics',
  government: 'Government',
}

// JAMB: English and three others, 180 questions in 120 minutes, so 40 seconds
// each. Ours are shorter mocks at the same pace. `min` and `max` count the
// subjects to pick; `fixed` is always included.
export const EXAMS = {
  jamb: { name: 'JAMB', about: 'Use of English and three other subjects, at JAMB’s pace: 40 seconds a question.', fixed: ['english'], min: 4, max: 4, pace: 40 },
  waec: { name: 'WAEC', about: 'Objective questions in one subject, graded A1 to F9.', fixed: [], min: 1, max: 1, pace: 75 },
  putme: { name: 'Post-UTME', about: 'Quick questions in up to four subjects. Every school sets its own, so check which subjects yours asks for.', fixed: [], min: 1, max: 4, pace: 30 },
}

// Questions per subject.
export const LENGTHS = [10, 20]

// The picks with one subject tapped: on or off, never past the exam's limit
// (for a single-subject exam, tapping another swaps it).
export function toggleSubject(exam, picked, id) {
  const { fixed, max } = EXAMS[exam]
  if (fixed.includes(id)) return picked
  if (picked.includes(id)) return picked.filter((s) => s !== id)
  if (max === 1) return [id]
  return picked.length >= max ? picked : [...picked, id]
}

// What an exam starts with: its fixed subjects, then earlier picks that fit.
export function startSubjects(exam, earlier = []) {
  const { fixed, max } = EXAMS[exam]
  return [...new Set([...fixed, ...earlier.filter((s) => s in SUBJECTS)])].slice(0, max)
}

// A mock to sit, in the shape ExamRunning (ExamMode.jsx) takes. Subjects keep
// the order they're listed in; questions and options are shuffled.
export function buildMock({ exam, subjects, perSubject, now = Date.now() }) {
  const order = Object.keys(SUBJECTS).filter((s) => subjects.includes(s))
  const deck = order.flatMap((subject, moduleIndex) =>
    shuffled(EXAM_QUESTIONS[subject].map((row, i) => ({ row, i })))
      .slice(0, perSubject)
      .map(({ row: [topic, question, options, explanation], i }) => {
        const mixed = shuffled(options)
        return { id: `${subject}-${i}`, moduleIndex, moduleTitle: SUBJECTS[subject], topic, question, options: mixed, correctIndex: mixed.indexOf(options[0]), explanation }
      }),
  )
  return { exam, subjects: order, deck, startedAt: now, endsAt: now + deck.length * EXAMS[exam].pace * 1000, answers: new Map(), flagged: new Set(), index: 0 }
}

// WASSCE grades by percentage.
const WAEC_GRADES = [
  [75, 'A1'],
  [70, 'B2'],
  [65, 'B3'],
  [60, 'C4'],
  [55, 'C5'],
  [50, 'C6'],
  [45, 'D7'],
  [40, 'E8'],
  [0, 'F9'],
]
export const waecGrade = (percent) => WAEC_GRADES.find(([min]) => percent >= min)[1]

// A finished mock, marked: the headline score, each subject, and the topics
// with mistakes (most missed first).
export function markMock({ exam, subjects, deck, answers }) {
  const right = (q) => answers.get(q.id) === q.options[q.correctIndex]
  const correct = deck.filter(right).length
  const percent = deck.length ? Math.round((correct / deck.length) * 100) : 0
  const bySubject = subjects.map((id) => {
    const items = deck.filter((q) => q.moduleTitle === SUBJECTS[id])
    const got = items.filter(right).length
    return { id, name: SUBJECTS[id], correct: got, total: items.length, score: items.length ? Math.round((got / items.length) * 100) : 0 }
  })
  const missed = new Map()
  for (const q of deck) {
    if (right(q)) continue
    const key = `${q.moduleTitle}|${q.topic}`
    missed.set(key, { subject: q.moduleTitle, topic: q.topic, missed: (missed.get(key)?.missed ?? 0) + 1 })
  }
  const total = bySubject.reduce((sum, s) => sum + s.score, 0)
  const headline = exam === 'jamb' ? `${total}/400` : exam === 'waec' ? waecGrade(percent) : `${percent}%`
  return { headline, correct, total: deck.length, percent, bySubject, weak: [...missed.values()].sort((a, b) => b.missed - a.missed) }
}

// What a student posts about a mock. A low score isn't shown off.
export function mockMessage({ exam, headline, percent }) {
  const name = EXAMS[exam].name
  if (percent < 50) return `Practising for ${name} on StudyPack: timed mocks with every answer explained. Try one free:`
  return `I got ${headline} on a ${name} practice mock on StudyPack ${percent >= 80 ? '🔥' : '💪'} Can you beat it? Free to try:`
}

// The Exam prep screen's own address, for shares.
export const examPrepUrl = ({ origin = window.location.origin, ref = 'share-mock' } = {}) => `${origin}/?ref=${encodeURIComponent(ref)}#/exams`

// On this device: { exam, picks, running, last: [{ exam, headline, at }] }.
const KEY = 'studypack.examprep.v1'
const LAST_KEPT = 10

export function readPrep(storage = globalThis.localStorage) {
  try {
    const saved = JSON.parse(storage?.getItem(KEY) ?? '{}')
    const r = saved?.running
    const whole = r && EXAMS[r.exam] && Array.isArray(r.subjects) && Array.isArray(r.deck) && r.deck.length && Array.isArray(r.answers) && Array.isArray(r.flagged)
    return {
      exam: EXAMS[saved?.exam] ? saved.exam : 'jamb',
      picks: Array.isArray(saved?.picks) ? saved.picks.filter((s) => s in SUBJECTS) : [],
      running: whole ? { ...r, answers: new Map(r.answers), flagged: new Set(r.flagged) } : null,
      last: Array.isArray(saved?.last) ? saved.last.filter((l) => EXAMS[l?.exam]).slice(0, LAST_KEPT) : [],
    }
  } catch {
    return { exam: 'jamb', picks: [], running: null, last: [] }
  }
}

export function savePrep(change, storage = globalThis.localStorage) {
  const next = { ...readPrep(storage), ...change }
  const { running } = next
  try {
    storage?.setItem(
      KEY,
      JSON.stringify({ ...next, last: next.last.slice(0, LAST_KEPT), running: running && { ...running, answers: [...running.answers], flagged: [...running.flagged] } }),
    )
  } catch {
    // Storage full or blocked: the mock still works, it just won't survive a reload.
  }
}
