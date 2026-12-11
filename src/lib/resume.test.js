import assert from 'node:assert/strict'
import { test } from 'node:test'
import { paperKey, readChecked, readLast, readPaper, rememberPack, rememberPaper, resumeItem, savePaper } from './resume.js'

const store = () => {
  const data = new Map()
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) }
}

test('a bank paper and a saved copy of it share one progress key', () => {
  assert.equal(paperKey({ id: 'p1', fromBank: true }), 'bank:p1')
  assert.equal(paperKey({ id: 'local-9', bankId: 'p1' }), 'bank:p1')
  assert.equal(paperKey({ id: 'local-9' }), 'own:local-9')
})

test('the last pack comes back with the screen it was on', () => {
  const s = store()
  assert.equal(readLast(s), null)
  const entry = { id: 'e1', fingerprint: 'fp1' }
  rememberPack(entry, 'flashcards', s)
  assert.deepEqual(resumeItem(readLast(s), { entries: [entry], storage: s }), { kind: 'pack', entry, view: 'flashcards', where: 'Flashcards' })
  // Not a pack screen: ignored. A deleted pack: nothing to show.
  rememberPack(entry, 'library', s)
  assert.equal(readLast(s).view, 'flashcards')
  assert.equal(resumeItem(readLast(s), { entries: [], storage: s }), null)
  // The same pack under another id (synced from another device): found by its fingerprint.
  const twin = { id: 'e9', fingerprint: 'fp1' }
  assert.equal(resumeItem(readLast(s), { entries: [twin], storage: s }).entry, twin)
})

test('opening a paper without checking anything writes nothing (so it never beats newer progress from another device)', () => {
  const s = store()
  savePaper('bank:p1', { checked: new Set() }, s, 100)
  assert.equal(s.getItem('studypack.paper-progress.v1'), null)
  savePaper('bank:p1', { checked: new Set([1]) }, s, 200)
  savePaper('bank:p1', { checked: new Set([1]) }, s, 300)
  assert.equal(JSON.parse(s.getItem('studypack.paper-progress.v1'))['bank:p1'].at, 200)
})

test('a paper shows how far the student got, and goes once every answer is checked', () => {
  const s = store()
  rememberPaper({ key: 'bank:p1', title: 'MTH 101 practice questions', course: 'MTH 101', total: 3, practice: true }, s)
  assert.deepEqual(resumeItem(readLast(s), { storage: s }), { kind: 'paper', source: 'bank', id: 'p1', title: 'MTH 101 practice questions', course: 'MTH 101', practice: true, total: 3, done: 0, missed: 0 })
  savePaper('bank:p1', { checked: new Set([2, 0]) }, s)
  assert.deepEqual([...readChecked('bank:p1', s)], [0, 2])
  assert.equal(resumeItem(readLast(s), { storage: s }).done, 2)
  savePaper('bank:p1', { checked: new Set([0, 1, 2]) }, s)
  assert.equal(resumeItem(readLast(s), { storage: s }), null)
})

test('"Got it" and "Missed it" are kept; a finished paper with misses stays on home to redo them', () => {
  const s = store()
  rememberPaper({ key: 'bank:p1', title: 'MTH 101 practice questions', course: 'MTH 101', total: 3, practice: true }, s)
  savePaper('bank:p1', { checked: new Set([0, 1]), marks: { 0: 'got', 1: 'missed', 2: 'got' } }, s, 100)
  assert.deepEqual(JSON.parse(s.getItem('studypack.paper-progress.v1'))['bank:p1'], { checked: [0, 1], got: [0], missed: [1], at: 100 }, 'no mark for an unchecked answer')
  assert.deepEqual(readPaper('bank:p1', s).marks, { 0: 'got', 1: 'missed' })
  assert.equal(resumeItem(readLast(s), { storage: s }).missed, 1)
  savePaper('bank:p1', { checked: new Set([0, 1]), marks: { 0: 'got', 1: 'got' } }, s, 200)
  assert.equal(JSON.parse(s.getItem('studypack.paper-progress.v1'))['bank:p1'].at, 200, 'changing a mark counts as newer')
  savePaper('bank:p1', { checked: new Set([0, 1, 2]), marks: { 0: 'got', 1: 'missed' } }, s)
  assert.deepEqual(resumeItem(readLast(s), { storage: s }), { kind: 'paper', source: 'bank', id: 'p1', title: 'MTH 101 practice questions', course: 'MTH 101', practice: true, total: 3, done: 3, missed: 1 })
  savePaper('bank:p1', { checked: new Set([0, 1, 2]), marks: { 0: 'got', 1: 'got' } }, s)
  assert.equal(resumeItem(readLast(s), { storage: s }), null, 'all checked, none missed')
})

test("a deleted paper of the student's own isn't offered", () => {
  const s = store()
  rememberPaper({ key: 'own:x1', title: 'EEE 207 test', course: 'EEE 207', total: 5 }, s)
  assert.equal(resumeItem(readLast(s), { ownPapers: [], storage: s }), null)
  assert.equal(resumeItem(readLast(s), { ownPapers: [{ id: 'x1' }], storage: s }).id, 'x1')
})

test('progress is kept for the 30 most recent papers', () => {
  const s = store()
  for (let i = 0; i < 32; i++) savePaper(`bank:p${i}`, { checked: new Set([0]) }, s, 1000 + i)
  assert.equal(readChecked('bank:p0', s).size, 0)
  assert.equal(readChecked('bank:p1', s).size, 0)
  assert.equal(readChecked('bank:p2', s).size, 1)
  assert.equal(readChecked('bank:p31', s).size, 1)
})

test('broken storage is ignored', () => {
  const s = store()
  s.setItem('studypack.resume.v1', '{oops')
  s.setItem('studypack.paper-progress.v1', '[1,2]')
  assert.equal(readLast(s), null)
  assert.equal(readChecked('bank:p1', s).size, 0)
})
