import assert from 'node:assert/strict'
import { test } from 'node:test'
import { matchPacks, nearPacks, popularPacks, searchWords } from './packSearch.js'

const packs = [
  { id: 'a', course: 'CHM 101 General Chemistry I', title: 'General Chemistry I', topic: 'Atomic Structure', verified: true, sharedAt: 0 },
  { id: 'b', course: 'PHY 102 General Physics II', title: 'Physics II', topic: 'Electricity and Magnetism', verified: true, sharedAt: 0 },
  { id: 'c', course: 'MTH 101 Elementary Mathematics I', title: 'Maths I', topic: 'Sets and Functions', verified: false, sharedAt: 5 },
  { id: 'd', course: 'EEE 207 Circuit Theory', title: 'Circuits', topic: 'Thevenin and Norton', verified: false, sharedAt: 9 },
]
const ids = (list) => list.map((p) => p.id)

test('searchWords splits codes and maps common names', () => {
  assert.deepEqual(searchWords('CHEM101'), ['chm', '101'])
  assert.deepEqual(searchWords('  mth-101  sets '), ['mth', '101', 'sets'])
})

test('matchPacks finds a course however the code is typed', () => {
  for (const q of ['CHM101', 'chm 101', 'CHEM 101', 'Chm-101', 'chemistry']) assert.deepEqual(ids(matchPacks(packs, q)), ['a'], q)
  assert.deepEqual(ids(matchPacks(packs, '101')), ['a', 'c'])
  assert.deepEqual(ids(matchPacks(packs, 'magnet')), ['b'])
  assert.equal(matchPacks(packs, '').length, 4)
  assert.deepEqual(ids(matchPacks(packs, '10')), [])
})

test('nearPacks suggests the closest packs when nothing matches', () => {
  assert.deepEqual(matchPacks(packs, 'CHM 102'), [])
  assert.deepEqual(ids(nearPacks(packs, 'CHM 102')), ['a', 'b'])
  assert.equal(nearPacks(packs, 'PHY 101')[0].id, 'b')
  assert.equal(nearPacks(packs, 'CHN 101')[0].id, 'a')
  assert.equal(nearPacks(packs, 'circuit analysis')[0].id, 'd')
  assert.deepEqual(nearPacks(packs, 'GST 111'), [])
  assert.deepEqual(nearPacks(packs, ''), [])
})

test('popularPacks puts verified first, then newest', () => {
  assert.deepEqual(ids(popularPacks(packs, 3)), ['a', 'b', 'd'])
})

test('suggestions show each course once', () => {
  const twice = [...packs, { id: 'a2', course: 'CHM 101 General Chemistry I', title: 'General Chemistry I', topic: 'Bonding', verified: true, sharedAt: 1 }]
  assert.deepEqual(ids(popularPacks(twice, 3)), ['a2', 'b', 'd'])
  const chem = [...twice, { id: 'e', course: 'CHM 102 General Chemistry II', title: 'Chemistry II', topic: 'Gases', verified: true, sharedAt: 0 }]
  assert.deepEqual(ids(popularPacks(chem, 4)), ['a2', 'b', 'd', 'c'])
  assert.equal(nearPacks(twice, 'CHM 109')[0].id, 'a2')
  assert.equal(new Set(nearPacks(twice, 'CHM 109').map((p) => p.course)).size, nearPacks(twice, 'CHM 109').length)
})
