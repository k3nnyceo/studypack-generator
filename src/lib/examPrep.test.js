import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BANK_SIZE, EXAMS, FULL, buildDrill, buildMock, LENGTHS, lengthsFor, markMock, markSeen, mockMessage, parentReport, readPrep, savePrep, startSubjects, SUBJECTS, toggleSubject, topicsOf, waecGrade } from './examPrep.js'
import { EXAM_QUESTIONS } from './examQuestions.js'
import { examPrepUrl, MOCKS, readMockParam } from './mockLinks.js'

const memory = () => {
  const data = new Map()
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) }
}

test('every subject has enough well-formed questions, with no repeats', () => {
  assert.deepEqual(Object.keys(EXAM_QUESTIONS).sort(), Object.keys(SUBJECTS).sort())
  const seen = new Set()
  for (const [subject, rows] of Object.entries(EXAM_QUESTIONS)) {
    assert.ok(rows.length >= Math.max(...LENGTHS), `${subject} has ${rows.length}`)
    // Enough that a second full JAMB mock (60 English, 40 a subject) is mostly new.
    assert.ok(rows.length >= 100, `${subject} has at least 100 questions`)
    for (const [topic, question, options, why, ...rest] of rows) {
      const at = `${subject}: ${question}`
      assert.equal(rest.length, 0, at)
      assert.ok(topic && question && why, at)
      assert.equal(options.length, 4, at)
      assert.equal(new Set(options.map((o) => o.toLowerCase())).size, 4, `${at} repeats an option`)
      assert.ok(!seen.has(question), `${at} is repeated`)
      seen.add(question)
    }
  }
})

test('a JAMB mock has English first, four subjects and 40 seconds a question', () => {
  const mock = buildMock({ exam: 'jamb', subjects: ['physics', 'english', 'biology', 'chemistry'], perSubject: 10, now: 1000 })
  assert.deepEqual(mock.subjects, ['english', 'physics', 'chemistry', 'biology'])
  assert.equal(mock.deck.length, 40)
  assert.equal(mock.endsAt - mock.startedAt, 40 * 40 * 1000)
  for (const q of mock.deck) {
    const [subject, i] = q.id.split('-')
    assert.equal(q.options[q.correctIndex], EXAM_QUESTIONS[subject][i][2][0], 'the right answer survives the shuffle')
  }
})

test('marking: JAMB out of 400, WAEC by grade, Post-UTME by percentage, weak topics', () => {
  const sit = (exam, subjects, rightUntil) => {
    const mock = buildMock({ exam, subjects, perSubject: 10 })
    mock.deck.forEach((q, i) => i < rightUntil && mock.answers.set(q.id, q.options[q.correctIndex]))
    return markMock(mock)
  }
  const jamb = sit('jamb', ['english', 'mathematics', 'physics', 'chemistry'], 25)
  assert.equal(jamb.headline, '250/400')
  assert.deepEqual(
    jamb.bySubject.map((s) => s.score),
    [100, 100, 50, 0],
  )
  assert.equal(
    jamb.weak.reduce((n, w) => n + w.missed, 0),
    15,
    'unanswered questions count as missed',
  )
  assert.ok(jamb.weak.every((w, i, all) => i === 0 || all[i - 1].missed >= w.missed))
  assert.equal(sit('waec', ['biology'], 7).headline, 'B2')
  assert.equal(sit('putme', ['english', 'biology'], 13).headline, '65%')
  assert.deepEqual(sit('waec', ['biology'], 10).weak, [])
})

test('mocks use unseen questions first, then the ones seen longest ago', () => {
  const total = EXAM_QUESTIONS.physics.length
  let seen = []
  for (let i = 0; i < total / 20; i++) {
    const { deck } = buildMock({ exam: 'waec', subjects: ['physics'], perSubject: 20, seen })
    assert.ok(deck.every((q) => !seen.includes(q.id)), `mock ${i + 1} repeats a question`)
    seen = markSeen(seen, deck)
  }
  assert.equal(new Set(seen).size, total)
  const again = buildMock({ exam: 'waec', subjects: ['physics'], perSubject: 20, seen }).deck.map((q) => q.id)
  assert.deepEqual(again.sort(), seen.slice(0, 20).sort())
  assert.equal(markSeen(seen, [{ id: seen[0] }]).length, total, 'seen again moves to the end, not twice')
})

test('a drill covers the missed topics, new questions first', () => {
  const weak = [
    { subject: 'Physics', topic: 'Motion', missed: 2 },
    { subject: 'Use of English', topic: 'Concord', missed: 1 },
  ]
  const drill = buildDrill({ exam: 'jamb', weak, seen: ['physics-2', 'physics-3'] })
  assert.deepEqual(drill.subjects, ['english', 'physics'])
  assert.equal(drill.deck.length, 10)
  assert.ok(drill.deck.every((q) => ['Motion', 'Concord'].includes(q.topic)))
  const motion = drill.deck.filter((q) => q.topic === 'Motion')
  assert.equal(motion.length, 5, 'the topics take turns')
  assert.ok(motion.every((q) => !['physics-2', 'physics-3'].includes(q.id)), 'unseen Motion questions come first')
  assert.match(markMock(drill).headline, /^0%$/, 'a drill is never scored out of 400')
  assert.ok(buildDrill({ exam: 'waec', weak: [{ subject: 'Biology', topic: 'Respiration', missed: 1 }] }).deck.length >= 1)
})

test('the question bank lists every topic, and each can be practised alone', () => {
  let total = 0
  for (const subject of Object.keys(SUBJECTS)) {
    for (const { topic, count } of topicsOf(subject)) {
      total += count
      const { deck } = buildDrill({ exam: 'jamb', weak: [{ subject: SUBJECTS[subject], topic }] })
      assert.equal(deck.length, Math.min(count, 10), `${subject}: ${topic}`)
      assert.ok(deck.every((q) => q.topic === topic && q.id.startsWith(`${subject}-`)))
    }
  }
  assert.equal(total, BANK_SIZE)
})

test('a full JAMB mock: 180 questions in 120 minutes, for any subjects', () => {
  assert.deepEqual(lengthsFor('waec'), LENGTHS)
  assert.ok(lengthsFor('jamb').includes(FULL))
  const others = Object.keys(SUBJECTS).filter((s) => s !== 'english')
  for (let i = 0; i < others.length; i++) {
    const three = [0, 1, 2].map((k) => others[(i + k) % others.length])
    const mock = buildMock({ exam: 'jamb', subjects: ['english', ...three], perSubject: FULL, now: 0 })
    assert.equal(mock.deck.length, 180, three.join())
    assert.equal(new Set(mock.deck.map((q) => q.id)).size, 180)
    assert.equal(mock.deck.filter((q) => q.moduleTitle === SUBJECTS.english).length, 60)
    assert.equal(mock.endsAt, 120 * 60 * 1000)
    // Each subject counts for 100, whatever its number of questions.
    mock.deck.forEach((q) => q.moduleTitle === SUBJECTS.english && mock.answers.set(q.id, q.options[q.correctIndex]))
    const marked = markMock(mock)
    assert.equal(marked.headline, '100/400')
    assert.match(parentReport({ ...mock, ...marked }), /full-length practice mock, not an official JAMB result/)
  }
})

test('WAEC grade boundaries', () => {
  assert.deepEqual([100, 75, 74, 70, 65, 60, 55, 50, 49, 45, 40, 39, 0].map(waecGrade), ['A1', 'A1', 'B2', 'B2', 'B3', 'C4', 'C5', 'C6', 'D7', 'D7', 'E8', 'F9', 'F9'])
})

test('picking subjects keeps to each exam’s rules', () => {
  assert.deepEqual(toggleSubject('jamb', ['english'], 'english'), ['english'], 'English can’t be dropped from JAMB')
  assert.deepEqual(toggleSubject('jamb', ['english', 'physics'], 'physics'), ['english'])
  const full = ['english', 'physics', 'chemistry', 'biology']
  assert.deepEqual(toggleSubject('jamb', full, 'economics'), full)
  assert.deepEqual(toggleSubject('waec', ['biology'], 'physics'), ['physics'], 'one subject: tapping another swaps')
  assert.deepEqual(startSubjects('jamb', ['physics', 'nonsense']), ['english', 'physics'])
  assert.deepEqual(startSubjects('waec', ['physics', 'biology']), ['physics'])
})

test('a mock survives a reload, and broken storage starts fresh', () => {
  const s = memory()
  const mock = buildMock({ exam: 'waec', subjects: ['physics'], perSubject: 10 })
  mock.answers.set(mock.deck[0].id, 'x')
  mock.flagged.add(mock.deck[1].id)
  savePrep({ exam: 'waec', picks: ['physics'], running: mock }, s)
  assert.deepEqual(readPrep(s).running, mock)
  savePrep({ running: null, last: [{ exam: 'waec', headline: 'A1', at: 5 }] }, s)
  assert.equal(readPrep(s).running, null)
  assert.equal(readPrep(s).picks[0], 'physics')
  s.setItem('studypack.examprep.v1', '{broken')
  assert.equal(readPrep(s).exam, 'jamb')
})

test('shares show off a good score only, and link to Exam prep', () => {
  assert.match(mockMessage({ exam: 'jamb', headline: '310/400', percent: 78 }), /310\/400/)
  assert.doesNotMatch(mockMessage({ exam: 'jamb', headline: '120/400', percent: 30 }), /120/)
  assert.equal(examPrepUrl({ origin: 'https://x.test', exam: 'waec', ref: 'i-1' }), 'https://x.test/?mock=waec&ref=i-1#/exams')
  assert.deepEqual(Object.keys(MOCKS), Object.keys(EXAMS))
  for (const id of Object.keys(EXAMS)) assert.equal(MOCKS[id].name, EXAMS[id].name)
  assert.equal(readMockParam(new URLSearchParams('mock=jamb')), 'jamb')
  for (const bad of ['', 'mock=', 'mock=toString', 'mock=%3Cb%3E']) assert.equal(readMockParam(new URLSearchParams(bad)), null, bad)
})

test('the result for a parent: score, subjects, what to work on, and not official', () => {
  const mock = buildMock({ exam: 'jamb', subjects: ['english', 'mathematics', 'physics', 'chemistry'], perSubject: 10 })
  mock.deck.slice(0, 30).forEach((q) => mock.answers.set(q.id, q.options[q.correctIndex]))
  const text = parentReport({ exam: 'jamb', ...markMock(mock) })
  assert.match(text, /Score: 300\/400\* \(30 of 40 correct\)/)
  assert.match(text, /Use of English: 10\/10\n.*\n.*\nChemistry: 0\/10/)
  assert.equal(text.match(/^- .* \(Chemistry\)$/gm).length, 3)
  assert.match(text, /not an official JAMB result/)
  const one = buildMock({ exam: 'waec', subjects: ['biology'], perSubject: 10 })
  one.deck.forEach((q) => one.answers.set(q.id, q.options[q.correctIndex]))
  const full = parentReport({ exam: 'waec', ...markMock(one) })
  assert.match(full, /Score: A1\*.*\nSubject: Biology/)
  assert.doesNotMatch(full, /work on/)
})
