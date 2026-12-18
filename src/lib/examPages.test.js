import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { EXAM_PAGES, examPageHtml, samplesFor } from './examPages.js'
import { EXAMS, SUBJECTS } from './examPrep.js'
import { EXAM_QUESTIONS } from './examQuestions.js'
import { WAEC_THEORY } from './waecTheory.js'

const SITE = 'https://example.test'

test('every exam has a page, at an address the service worker keeps apart from the app', () => {
  assert.deepEqual(Object.keys(EXAM_PAGES), Object.keys(EXAMS))
  for (const { path } of Object.values(EXAM_PAGES)) assert.match(path, /^\/[\w-]+\.html$/)
  assert.ok(readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8').includes(String.raw`/^\/[\w-]+\.html$/`))
})

test('the home page links to every exam page', () => {
  const landing = readFileSync(new URL('../components/Landing.jsx', import.meta.url), 'utf8')
  for (const { path } of Object.values(EXAM_PAGES)) assert.ok(landing.includes(path), path)
})

test('samples: two a subject, the right answer marked, none shared between pages', () => {
  const seen = new Set()
  for (const exam of Object.keys(EXAM_PAGES)) {
    const samples = samplesFor(exam)
    assert.equal(samples.length, Object.keys(SUBJECTS).length * 2)
    assert.ok(new Set(samples.map((s) => s.answer)).size > 2)
    for (const s of samples) {
      const row = EXAM_QUESTIONS[s.subject].find((r) => r[1] === s.question && r[3] === s.why)
      assert.equal(s.options[s.answer], row[2][0])
      assert.deepEqual([...s.options].sort(), [...row[2]].sort())
      assert.ok(!seen.has(s.question), s.question)
      seen.add(s.question)
    }
  }
})

test('a page has its own title, address and links, and says the questions are ours', () => {
  const pages = Object.keys(EXAM_PAGES).map((exam) => examPageHtml(exam, SITE))
  assert.equal(new Set(pages.map((html) => html.match(/<title>(.*?)<\/title>/)[1])).size, pages.length)
  Object.entries(EXAM_PAGES).forEach(([exam, page], i) => {
    assert.ok(page.description.length <= 160, `${exam}: ${page.description.length}`)
    assert.ok(pages[i].includes(`<link rel="canonical" href="${SITE}${page.path}" />`))
    assert.ok(pages[i].includes(`href="/?mock=${exam}&amp;ref=page-${exam}#/exams"`))
    assert.match(pages[i], /StudyPack wrote them on common syllabus topics/)
    assert.ok(!/undefined|NaN|\[object/.test(pages[i]))
  })
})

test('the timings on the pages match the mocks', () => {
  assert.ok(EXAM_PAGES.jamb.how.join(' ').includes(`${EXAMS.jamb.pace} seconds`))
  assert.ok(EXAM_PAGES.waec.how.join(' ').includes(`${EXAMS.waec.pace} seconds`))
  assert.ok(EXAM_PAGES.putme.how.join(' ').includes(`${EXAMS.putme.pace} seconds`))
})

test('only the WAEC page has theory, one question a subject with its model answer', () => {
  const waec = examPageHtml('waec', SITE)
  assert.equal(waec.match(/Show the model answer/g).length, Object.keys(WAEC_THEORY).length)
  assert.ok(waec.includes(`${Object.values(WAEC_THEORY).flat().length} written questions`))
  assert.ok(!waec.includes('objective questions only'))
  for (const exam of ['jamb', 'putme']) assert.ok(!examPageHtml(exam, SITE).includes('Show the model answer'))
})
