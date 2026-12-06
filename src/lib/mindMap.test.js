// Run with: npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildMap, fitView, rootLabel, wrapLabel } from './mindMap.js'

// Five modules of three terms; module 2 mentions module 0's first term.
const pack = {
  title: 'Measurement – Study Guide',
  overview: '',
  modules: Array.from({ length: 5 }, (_, m) => ({
    title: `Module ${m}`,
    summary: m === 2 ? 'Builds on the measurand.' : 'Text.',
    keyPoints: [],
    definitions: Array.from({ length: 3 }, (_, t) => ({ term: t === 0 && m === 0 ? 'Measurand' : `Term ${m}${t}`, definition: 'Meaning.' })),
  })),
}

test('labels wrap between words and are cut with an ellipsis', () => {
  assert.deepEqual(wrapLabel('Measurement'), ['Measurement'])
  assert.deepEqual(wrapLabel('Elements of a Measurement System', 2, 18), ['Elements of a', 'Measurement System'])
  assert.deepEqual(wrapLabel('one two three four five six seven eight nine', 2, 10), ['one two', 'three fou…'])
  assert.equal(rootLabel({ title: 'Concept of Measurement Systems – Study Guide' }), 'Concept of Measurement Systems')
  assert.equal(rootLabel({ title: ' – Study Guide', topic: 'Thermodynamics' }), 'Thermodynamics')
})

test('every module gets a branch and every key term a node around it', () => {
  const map = buildMap(pack)
  assert.equal(map.modules.length, pack.modules.length)
  assert.equal(map.terms.length, pack.modules.reduce((n, m) => n + m.definitions.length, 0))
  // Terms sit further out than their module, roughly in its direction.
  for (const t of map.terms) {
    const m = map.modules[t.module]
    assert.ok(Math.hypot(t.x, t.y) > Math.hypot(m.x, m.y))
    assert.ok(t.x * m.x + t.y * m.y > 0, `${t.label} points away from its module`)
  }
  assert.ok(map.links.length > 0)
  for (const l of map.links) assert.notEqual(map.terms.find((t) => t.id === l.term).module, l.module)
})

test('a module with no definitions uses its key points; links find plurals', () => {
  const map = buildMap({
    title: 'T',
    overview: '',
    modules: [
      { title: 'Standards', summary: 'About the primary standard.', keyPoints: [], definitions: [{ term: 'Primary standard', definition: 'The top one.' }] },
      { title: 'Labs', summary: 'Labs keep primary standards safe.', keyPoints: ['Calibration traces every instrument back to a national laboratory reference'], definitions: [] },
    ],
  })
  assert.deepEqual(
    map.terms.map((t) => t.label),
    ['Primary standard', 'Calibration traces every instrument back to…'],
  )
  assert.deepEqual(map.links, [{ term: 'm0-t0', module: 1 }])
})

test('fitting keeps the whole box in view at the frame’s shape', () => {
  const v = fitView({ x: -100, y: -50, w: 200, h: 100 }, 400, 400)
  assert.equal(v.w, 200)
  assert.equal(v.h, 200)
  assert.equal(v.y, -100)
})

test('the shared picture has the title, every module and term, and the footer', async () => {
  const { mapSvg, mapFileName, WIDTH, HEIGHT } = await import('./mindMapImage.js')
  const guide = { ...pack, title: 'Signals & <Systems> – Study Guide', course: 'eee 207' }
  const svg = mapSvg(guide, { site: 'example.test' })
  assert.match(svg, new RegExp(`width="${WIDTH}" height="${HEIGHT}"`))
  assert.match(svg, /Signals &amp; &lt;Systems&gt;/)
  assert.doesNotMatch(svg, /<Systems>/, 'text is escaped')
  assert.match(svg, />EEE 207</)
  for (const m of pack.modules) assert.match(svg, new RegExp(`>${m.title}<`))
  assert.match(svg, />Measurand</)
  assert.match(svg, />example\.test</)
  assert.equal(mapFileName(guide), 'signals-systems-mind-map.png')
  assert.equal(mapFileName({ title: '???' }), 'study-pack-mind-map.png')
})
