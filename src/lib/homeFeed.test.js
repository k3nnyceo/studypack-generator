import assert from 'node:assert/strict'
import { test } from 'node:test'
import { courseCode, courseWash, coverColors, coverStyle, withoutCode, defaultLevel, firstName, greeting, hide, levelOf, levelsIn, papersAt, readHidden } from './homeFeed.js'

const store = () => {
  const data = new Map()
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) }
}

test('the greeting follows Lagos time', () => {
  // 06:30 UTC is 07:30 in Lagos; 15:30 UTC is 16:30; 17:30 UTC is 18:30.
  assert.equal(greeting(new Date('2026-12-11T06:30:00Z')), 'Good morning')
  assert.equal(greeting(new Date('2026-12-11T15:30:00Z')), 'Good afternoon')
  assert.equal(greeting(new Date('2026-12-11T17:30:00Z')), 'Good evening')
  assert.equal(greeting(new Date('2026-12-11T23:30:00Z')), 'Good morning')
})

test('first names and course levels', () => {
  assert.equal(firstName({ name: '  Ada  Obi ' }), 'Ada')
  assert.equal(firstName({}), '')
  assert.equal(levelOf('MTH 101'), 100)
  assert.equal(levelOf('eee207'), 200)
  assert.equal(levelOf('Uncategorized'), null)
})

test('practice papers by level, and the level to show first', () => {
  const papers = [
    { course: 'PHY 101', practice: true },
    { course: 'EEE 207', practice: true },
    { course: 'CHM 101', practice: true },
    { course: 'EEE 207', practice: false },
  ]
  assert.deepEqual(levelsIn(papers), [100, 200])
  assert.deepEqual(papersAt(papers, 100).map((p) => p.course), ['CHM 101', 'PHY 101'])
  assert.deepEqual(papersAt(papers, 200).map((p) => p.course), ['EEE 207'])
  assert.equal(defaultLevel([], papers), 100)
  assert.equal(defaultLevel([{ course: 'EEE 207' }, { course: 'EEE 211' }, { course: 'MTH 101' }], papers), 200)
  assert.equal(defaultLevel([{ course: 'EEE 307' }], papers), 100)
  assert.equal(defaultLevel([], []), null)
})

test('a subject keeps its cover colour', () => {
  assert.deepEqual(coverColors('MTH 101'), coverColors('MTH 102'))
  assert.equal(coverColors('PHY 101').length, 2)
})

test('closed cards stay closed on this device', () => {
  const s = store()
  assert.deepEqual(readHidden(s), [])
  hide('install', s)
  hide('install', s)
  assert.deepEqual(hide('x', s), ['install', 'x'])
  assert.deepEqual(readHidden(s), ['install', 'x'])
})

test('course codes from course names and titles', () => {
  assert.equal(courseCode('Uncategorized', 'GST 111 — Communication in English'), 'GST 111')
  assert.equal(courseCode('EEE 207 Measurements & Instrumentation'), 'EEE 207')
  assert.equal(courseCode('mth101'), 'MTH 101')
  assert.equal(courseCode('Strength of Materials'), '')
  assert.equal(withoutCode('GST 111 — Communication in English'), 'Communication in English')
  assert.equal(withoutCode('Measurement Systems'), 'Measurement Systems')
})

test('courseWash tints with the course cover colour', () => {
  const [from] = coverColors('MTH 101')
  const { wash, washDark } = courseWash('MTH 101')
  const rgb = [1, 3, 5].map((i) => parseInt(from.slice(i, i + 2), 16)).join(' ')
  assert.equal(wash, `rgb(${rgb} / 0.3)`)
  assert.equal(washDark, `rgb(${rgb} / 0.3)`)
  assert.deepEqual(courseWash('MTH 101'), courseWash('MTH 202'))
})

test('coverStyle lights the course colours, with an optional glow', () => {
  const [from, to] = coverColors('CHM 101')
  const lit = coverStyle(from, to)
  assert.ok(lit.backgroundImage.includes(from) && lit.backgroundImage.includes(to))
  assert.ok(lit.boxShadow.includes(to))
  assert.equal(coverStyle(from, to, { shadow: false }).boxShadow, undefined)
})
