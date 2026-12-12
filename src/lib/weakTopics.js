// "Your weak topics" on the Today screen (src/components/WeakTopics.jsx): the
// past-paper answers the student marked "Missed it" (src/lib/resume.js),
// grouped by the question's topic across papers, and the pack-quiz questions
// they last got wrong (src/lib/quizResults.js), by module. Most missed first.
// A paper topic comes with the paper to try again and, where one fits, a pack
// to revise from; a quiz topic with its pack and module. Nothing new is
// stored: marks and quiz answers already follow the account, and papers are
// read from this device or the bank.
import { courseCode } from './homeFeed.js'
import { packToRevise } from './pastQuestions.js'

// `progress`: { [paper key]: { missed: [question index], at } };
// `papers`: { [paper key]: { course, title, questions } }.
// -> [{ id, topic, course, missed, paperKey, pack }]
export function weakTopics({ progress = {}, papers = {}, entries = [], limit = 5 }) {
  const groups = new Map()
  for (const [key, record] of Object.entries(progress)) {
    const paper = papers[key]
    const missed = Array.isArray(record?.missed) ? record.missed : []
    if (!paper || !missed.length) continue
    const course = courseCode(paper.course, paper.title) || String(paper.course ?? '').trim()
    for (const i of missed) {
      const question = paper.questions?.[i]
      if (!question) continue
      const topic = String(question.topic ?? '').trim() || `${course || 'Other'} questions`
      const id = `${course}|${topic.toLowerCase()}`
      const group = groups.get(id) ?? { id, topic, course, missed: 0, at: 0, byPaper: {}, question }
      group.missed++
      group.byPaper[key] = (group.byPaper[key] ?? 0) + 1
      group.at = Math.max(group.at, Number(record.at) || 0)
      groups.set(id, group)
    }
  }
  return [...groups.values()]
    .sort((a, b) => b.missed - a.missed || b.at - a.at)
    .slice(0, limit)
    .map(({ id, topic, course, missed, byPaper, question, at }) => ({
      id,
      topic,
      course,
      missed,
      paperKey: Object.entries(byPaper).sort((a, b) => b[1] - a[1])[0][0],
      pack: packToRevise(question, entries),
      at,
    }))
}

// Pack-quiz topics: per pack (`results` is { [pack fingerprint]: { [question
// id]: { last, at } } }), the modules with questions whose latest answer was
// wrong. Question ids start with their module ("m2-q4", src/lib/quiz.js).
// -> [{ id, topic, course, missed, entry, moduleIndex, at, quiz: true }]
export function quizWeakTopics({ results = {}, entries = [] }) {
  const out = []
  for (const [print, answers] of Object.entries(results)) {
    const entry = entries.find((e) => e.fingerprint === print)
    if (!entry || !answers || typeof answers !== 'object') continue
    const modules = new Map()
    for (const [id, record] of Object.entries(answers)) {
      const [, mod, kind, n] = /^m(\d+)-(q|auto)(\d+)$/.exec(id) ?? []
      const index = Number(mod)
      const module = entry.guide?.modules?.[index]
      // Only questions the pack still has (a pack's own quiz, or one made from its definitions).
      const exists = module && Number(n) < (kind === 'q' ? (module.quiz?.length ?? 0) : (module.definitions?.length ?? 0))
      if (!exists || record?.last !== false) continue
      const m = modules.get(index) ?? { missed: 0, at: 0 }
      m.missed++
      m.at = Math.max(m.at, Number(record.at) || 0)
      modules.set(index, m)
    }
    const course = courseCode(entry.course, entry.topic, entry.title) || String(entry.course ?? '').trim()
    for (const [moduleIndex, { missed, at }] of modules) {
      out.push({ id: `quiz|${print}|${moduleIndex}`, topic: entry.guide.modules[moduleIndex].title, course, missed, entry, moduleIndex, at, quiz: true })
    }
  }
  return out
}

// Both lists together, most missed first (then the most recent), `limit` long.
export function allWeakTopics({ progress, papers, results, entries = [], limit = 5 }) {
  return [...weakTopics({ progress, papers, entries, limit: Infinity }), ...quizWeakTopics({ results, entries })]
    .sort((a, b) => b.missed - a.missed || b.at - a.at)
    .slice(0, limit)
}

// The papers behind the misses: the student's own copies from this device
// (a saved bank paper counts as the bank one), the rest fetched from the bank
// with `fetchPaper` (src/lib/paperBank.js). A paper that can't be read is left out.
export async function loadMissedPapers(progress, { ownPapers = [], fetchPaper }) {
  const papers = {}
  const keys = Object.entries(progress)
    .filter(([, record]) => Array.isArray(record?.missed) && record.missed.length)
    .map(([key]) => key)
  await Promise.all(
    keys.map(async (key) => {
      const [source, id] = key.split(/:(.*)/s)
      const own = source === 'own' ? ownPapers.find((p) => p.id === id) : ownPapers.find((p) => p.bankId === id)
      if (own) papers[key] = own
      else if (source === 'bank' && fetchPaper) papers[key] = await fetchPaper(id).catch(() => null)
      if (!papers[key]) delete papers[key]
    }),
  )
  return papers
}

// The exam-eve card on home: the day before an exam (or on the day), that
// course's weakest topics and the one thing to do now. `exam` is from
// examCards() (src/lib/examPlan.js): { code, paper, pack }.
// -> { weak: [topic], action: { kind: 'quiz', topic } | { kind: 'paper', id } | { kind: 'pack', entry } | null, label }
export function eveFocus(exam, topics = []) {
  const weak = topics.filter((t) => t.course === exam.code).slice(0, 3)
  const first = weak[0]
  if (first?.quiz) return { weak, action: { kind: 'quiz', topic: first }, label: 'Practise your weakest topic' }
  if (first) {
    const [source, id] = first.paperKey.split(/:(.*)/s)
    return { weak, action: { kind: 'paper', id: source === 'own' ? first.paperKey : id }, label: 'Redo what you missed' }
  }
  if (exam.paper) return { weak, action: { kind: 'paper', id: exam.paper.id }, label: 'One last practice paper' }
  if (exam.pack) return { weak, action: { kind: 'pack', entry: exam.pack }, label: 'Go over your pack' }
  return { weak, action: null, label: '' }
}
