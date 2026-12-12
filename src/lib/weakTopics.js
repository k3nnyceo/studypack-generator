// "Your weak topics" on the Today screen (src/components/WeakTopics.jsx): the
// past-paper answers the student marked "Missed it" (src/lib/resume.js),
// grouped by the question's topic across papers, most missed first. Each comes
// with the paper to try again and, where one fits, the student's pack to
// revise from. Nothing new is stored: the marks already follow the account,
// and the papers are read from this device or the bank.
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
    .map(({ id, topic, course, missed, byPaper, question }) => ({
      id,
      topic,
      course,
      missed,
      paperKey: Object.entries(byPaper).sort((a, b) => b[1] - a[1])[0][0],
      pack: packToRevise(question, entries),
    }))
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
