// Run with: npm test
// "Your weak topics" (src/lib/weakTopics.js).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { allWeakTopics, eveFocus, loadMissedPapers, quizWeakTopics, weakTopics } from './weakTopics.js'

const chm = {
  course: 'CHM 102',
  title: 'CHM 102 practice questions',
  questions: [
    { topic: 'Gas laws', question: 'State Boyle’s law.' },
    { topic: 'Gas laws', question: 'A gas at 2 atm…' },
    { topic: 'Acids and bases', question: 'Define a Brønsted acid.' },
    { question: 'Balance this equation.' },
  ],
}
const old = { course: 'CHM 102', title: 'CHM 102 2023 exam', questions: [{ topic: 'gas laws', question: 'Charles’s law…' }] }

test('misses are grouped by topic across papers, most missed first, with a paper and pack', () => {
  const progress = {
    'bank:p1': { checked: [0, 1, 2, 3], missed: [0, 1, 3], at: 200 },
    'own:x1': { checked: [0], missed: [0], at: 300 },
    'bank:p2': { checked: [0], missed: [], at: 400 },
    'bank:gone': { missed: [0], at: 500 },
  }
  const entries = [{ id: 'e1', title: 'Gases', topic: 'The gas laws', course: 'CHM 102', guide: { modules: [{ title: 'Boyle’s law and Charles’s law' }] } }]
  const topics = weakTopics({ progress, papers: { 'bank:p1': chm, 'own:x1': old, 'bank:p2': chm }, entries })
  assert.deepEqual(
    topics.map((t) => [t.topic, t.course, t.missed, t.paperKey, t.pack?.id ?? null]),
    [
      ['Gas laws', 'CHM 102', 3, 'bank:p1', 'e1'],
      ['CHM 102 questions', 'CHM 102', 1, 'bank:p1', null],
    ],
  )
  assert.deepEqual(weakTopics({ progress: {}, papers: {} }), [])
})

test('papers are read from this device first, then the bank', async () => {
  const fetched = []
  const papers = await loadMissedPapers(
    { 'bank:p1': { missed: [0] }, 'bank:p2': { missed: [1] }, 'own:x1': { missed: [0] }, 'bank:p3': { missed: [] }, 'bank:bad': { missed: [0] } },
    {
      ownPapers: [{ id: 'x1', ...old }, { id: 'x2', bankId: 'p2', ...chm }],
      fetchPaper: async (id) => {
        fetched.push(id)
        if (id === 'bad') throw new Error('404')
        return chm
      },
    },
  )
  assert.deepEqual(fetched.sort(), ['bad', 'p1'])
  assert.deepEqual(Object.keys(papers).sort(), ['bank:p1', 'bank:p2', 'own:x1'])
})

test('quiz topics: modules with questions last answered wrong, from packs still in the library', () => {
  const entry = { id: 'e1', fingerprint: 'fp1', course: 'PHY 102 General Physics II', title: 'Electricity', guide: { modules: [{ title: 'Coulomb’s law', quiz: [{}, {}], definitions: [{}] }, { title: 'Electric fields', quiz: [{}] }] } }
  const results = {
    fp1: {
      'm0-q0': { tries: 2, missed: 2, last: false, at: 50 },
      'm0-q1': { tries: 1, missed: 1, last: false, at: 60 },
      'm0-auto0': { tries: 1, missed: 0, last: true, at: 70 },
      'm1-q0': { tries: 3, missed: 1, last: true, at: 80 },
      'm9-q0': { last: false, at: 1 },
      'm0-q5': { last: false, at: 1 },
      'm1-auto0': { last: false, at: 1 },
      junk: { last: false },
    },
    gone: { 'm0-q0': { last: false, at: 1 } },
  }
  assert.deepEqual(
    quizWeakTopics({ results, entries: [entry] }).map((t) => [t.topic, t.course, t.missed, t.moduleIndex, t.at, t.entry.id]),
    [['Coulomb’s law', 'PHY 102', 2, 0, 60, 'e1']],
  )

  const both = allWeakTopics({
    progress: { 'bank:p1': { missed: [0, 1, 3], at: 200 } },
    papers: { 'bank:p1': chm },
    results,
    entries: [entry],
  })
  assert.deepEqual(
    both.map((t) => [t.topic, t.missed, Boolean(t.quiz)]),
    [
      ['Gas laws', 2, false],
      ['Coulomb’s law', 2, true],
      ['CHM 102 questions', 1, false],
    ],
    'most missed first; level, the more recent',
  )
})

test('exam eve: that course\'s weakest topics and the one thing to do now', () => {
  const quiz = { course: 'PHY 102', topic: 'Coulomb’s law', missed: 2, quiz: true, entry: { id: 'e1' }, moduleIndex: 0 }
  const paper = { course: 'PHY 102', topic: 'Fields', missed: 1, paperKey: 'bank:p1' }
  const own = { course: 'CHM 102', topic: 'Gas laws', missed: 3, paperKey: 'own:x1' }
  const exam = { code: 'PHY 102', paper: { id: 'p9' }, pack: { id: 'e1' } }
  const focus = eveFocus(exam, [own, quiz, paper])
  assert.deepEqual(focus.weak, [quiz, paper])
  assert.deepEqual(focus.action, { kind: 'quiz', topic: quiz })
  assert.equal(focus.label, 'Practise your weakest topic')
  assert.deepEqual(eveFocus(exam, [paper]).action, { kind: 'paper', id: 'p1' })
  assert.deepEqual(eveFocus({ code: 'CHM 102' }, [own]).action, { kind: 'paper', id: 'own:x1' })
  assert.deepEqual(eveFocus(exam, []).action, { kind: 'paper', id: 'p9' })
  assert.deepEqual(eveFocus({ code: 'GST 111', pack: { id: 'e2' } }, []).action, { kind: 'pack', entry: { id: 'e2' } })
  assert.equal(eveFocus({ code: 'GST 111' }, []).action, null)
})
