// Run with: npm test
// Link previews for shared packs (server/packPage.js): the page gets the
// pack's title, description and picture; unknown packs get the normal page.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { memoryClassStore } from './classes.js'
import { handleOgImage, handlePackPage, withPackPreview, withScorePreview, withStreakPreview } from './packPage.js'
import { classCardElement, scoreCardElement } from './shareCard.js'
import { memoryStore } from './usageLimits.js'

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const origin = 'https://studypack-generator.vercel.app'
const MTH101 = '830f6007-c8d0-3a0d-b482-4f45a53473a0' // a ready-made pack

function fakeRes() {
  return {
    headers: {},
    writeHead(status, headers = {}) {
      this.status = status
      Object.assign(this.headers, headers)
    },
    end(body) {
      this.body = body
    },
  }
}
const req = (url) => ({ url, headers: { host: 'studypack-generator.vercel.app', 'x-forwarded-proto': 'https' }, socket: {} })

test('a pack link gets the pack in its preview tags', () => {
  const pack = { id: MTH101, course: 'MTH 101 Elementary Mathematics I', topic: 'Full course: 6 modules', title: 'MTH 101 — Elementary Mathematics I' }
  const out = withPackPreview(html, pack, origin)
  assert.match(out, /<title>MTH 101: free study pack · Full course: 6 modules \| StudyPack<\/title>/)
  assert.match(out, new RegExp(`<meta property="og:image" content="${origin}/api/pack-page\\?image=1&amp;pack=${MTH101}"`))
  assert.match(out, new RegExp(`<meta name="twitter:image" content="${origin}/api/pack-page\\?image=1&amp;pack=${MTH101}"`))
  assert.match(out, new RegExp(`<meta property="og:url" content="${origin}/\\?pack=${MTH101}"`))
  assert.match(out, /<meta property="og:description" content="Study guide, worked examples, flashcards and a quiz for MTH 101 Elementary Mathematics I\. Free on StudyPack\."/)
  // The rest of the page (the app itself) is untouched.
  assert.equal(out.match(/<script/g)?.length, html.match(/<script/g)?.length)
})

test('pack names from students are escaped', () => {
  const out = withPackPreview(html, { id: MTH101, topic: 'Tricky "quotes" <script>', title: 'x' }, origin)
  assert.doesNotMatch(out, /"quotes" <script>/, "the student's text never becomes a tag")
  assert.match(out, /Tricky &quot;quotes&quot; &lt;script&gt;/)
})

test('the page handler serves the pack preview, or the normal page for an unknown pack', async () => {
  const load = async () => html
  const known = fakeRes()
  await handlePackPage(req(`/api/pack-page?pack=${MTH101}&ref=i-abc1234`), known, { store: memoryStore(), env: {}, load })
  assert.equal(known.status, 200)
  assert.match(known.body, /og:image" content="https:\/\/studypack-generator\.vercel\.app\/api\/pack-page\?image=1&amp;pack=/)
  const unknown = fakeRes()
  await handlePackPage(req('/api/pack-page?pack=00000000-0000-0000-0000-000000000000'), unknown, { store: memoryStore(), env: {}, load })
  assert.equal(unknown.body, html)
  const broken = fakeRes()
  await handlePackPage(req(`/api/pack-page?pack=${MTH101}`), broken, { store: memoryStore(), env: {}, load: async () => { throw new Error('down') } })
  assert.equal(broken.status, 302)
})

test('the picture is drawn for a known pack; an unknown one gets the site picture', async () => {
  const drawn = fakeRes()
  let drew
  await handleOgImage(req(`/api/pack-page?image=1&pack=${MTH101}`), drawn, {
    store: memoryStore(),
    render: (pack) => ((drew = pack), new Response(new Uint8Array([137, 80, 78, 71]))),
  })
  assert.equal(drawn.status, 200)
  assert.equal(drawn.headers['Content-Type'], 'image/png')
  assert.equal(drew.course, 'MTH 101 Elementary Mathematics I')
  const unknown = fakeRes()
  await handleOgImage(req('/api/pack-page?image=1&pack=nope'), unknown, { store: memoryStore() })
  assert.equal(unknown.status, 302)
  assert.equal(unknown.headers.Location, '/og-image.jpg')
})

test('a shared streak gets its own preview and picture; nonsense numbers are ignored', async () => {
  const out = withStreakPreview(html, { streak: 6, level: 5, hours: 12 }, origin)
  assert.match(out, /<title>6 days in a row studying on StudyPack \| StudyPack<\/title>/)
  assert.match(out, /og:image" content="https:\/\/studypack-generator.vercel.app\/api\/pack-page\?image=1&amp;streak=6&amp;level=5&amp;h=12"/)

  const drawn = fakeRes()
  let drew
  await handleOgImage(req('/api/pack-page?image=1&streak=6&level=5&h=12'), drawn, {
    store: memoryStore(),
    renderStreak: (s) => ((drew = s), new Response(new Uint8Array([137, 80, 78, 71]))),
  })
  assert.equal(drawn.status, 200)
  assert.deepEqual(drew, { streak: 6, level: 5, hours: 12 })
  const fake = fakeRes()
  await handleOgImage(req('/api/pack-page?image=1&streak=99999999&level=5'), fake, { store: memoryStore() })
  assert.equal(fake.status, 302, 'not a real streak: the site picture')
})

test('a shared past-paper score gets its own preview and picture; nonsense is ignored', async () => {
  const out = withScorePreview(html, { got: 7, of: 10, course: 'PHY 108' }, origin, '850b6e347676')
  assert.match(out, /<title>7\/10 on PHY 108 past questions \| StudyPack<\/title>/)
  assert.match(out, /og:image" content="https:\/\/studypack-generator.vercel.app\/api\/pack-page\?image=1&amp;score=7&amp;of=10&amp;c=PHY%20108"/)
  assert.match(out, /og:url" content="https:\/\/studypack-generator.vercel.app\/\?score=7&amp;of=10&amp;c=PHY%20108&amp;paper=850b6e347676"/)

  const page = fakeRes()
  await handlePackPage(req('/?score=3&of=4&c=CHM+102&paper=abc123def456'), page, { store: memoryStore(), load: async () => html })
  assert.match(page.body, /3\/4 on CHM 102 past questions/)

  const drawn = fakeRes()
  let drew
  await handleOgImage(req('/api/pack-page?image=1&score=3&of=4&c=CHM+102'), drawn, {
    store: memoryStore(),
    renderScore: (s) => ((drew = s), new Response(new Uint8Array([137, 80, 78, 71]))),
  })
  assert.equal(drawn.status, 200)
  assert.deepEqual(drew, { got: 3, of: 4, course: 'CHM 102' })
  const fake = fakeRes()
  await handleOgImage(req('/api/pack-page?image=1&score=9&of=4'), fake, { store: memoryStore() })
  assert.equal(fake.status, 302, 'not a real score: the site picture')
  assert.match(JSON.stringify(scoreCardElement({ got: 3, of: 4, course: 'CHM 102' })), /3\/4.*on CHM 102 past questions/)
})

test('an Exam prep link gets its exam in the preview and picture; nonsense is ignored', async () => {
  const page = fakeRes()
  await handlePackPage(req('/?mock=jamb&ref=x'), page, { store: memoryStore(), env: {}, load: async () => html })
  assert.match(page.body, /<title>Free JAMB practice mock \| StudyPack<\/title>/)
  assert.match(page.body, /twitter:image" content="https:\/\/studypack-generator\.vercel\.app\/api\/pack-page\?image=1&amp;mock=jamb"/)
  const other = fakeRes()
  await handlePackPage(req('/?mock=constructor'), other, { store: memoryStore(), env: {}, load: async () => html })
  assert.equal(other.body, html)
  const drawn = fakeRes()
  let drew
  await handleOgImage(req('/api/pack-page?image=1&mock=waec'), drawn, { store: memoryStore(), renderMock: (m) => ((drew = m), new Response(new Uint8Array([137, 80, 78, 71]))) })
  assert.equal(drawn.status, 200)
  assert.equal(drew.name, 'WAEC')
})

test('a class invite gets the class in its preview and picture, never the board', async () => {
  const classStore = memoryClassStore()
  await classStore.putClass({ id: 'ab12cd34', name: 'EEE 207 · 300L <b>', owner: 'rep', ownerName: 'Chiamaka', pack: { title: 'Measurement – Study Guide', fingerprint: 'p1' }, createdAt: 1 })
  await classStore.addMember('ab12cd34', 'rep', { mid: 'm1', name: 'Chiamaka', joinedAt: 1 })
  await classStore.addMember('ab12cd34', 'ada', { mid: 'm2', name: 'Ada', joinedAt: 2 })
  const load = async () => html

  const page = fakeRes()
  await handlePackPage(req('/?class=ab12cd34&ref=class'), page, { store: memoryStore(), classStore, env: {}, load })
  assert.equal(page.status, 200)
  assert.match(page.body, /<title>Join EEE 207 · 300L &lt;b&gt; on StudyPack<\/title>/)
  assert.match(page.body, /og:description" content="Chiamaka started a weekly study leaderboard for EEE 207 · 300L &lt;b&gt;\. 2 students have joined\./)
  assert.match(page.body, /og:image" content="https:\/\/studypack-generator\.vercel\.app\/api\/pack-page\?image=1&amp;class=ab12cd34"/)
  assert.doesNotMatch(page.body, /Ada/)
  assert.equal(page.body.match(/<script/g)?.length, html.match(/<script/g)?.length)

  for (const url of ['/?class=zz99zz99', '/?class=BAD']) {
    const other = fakeRes()
    await handlePackPage(req(url), other, { store: memoryStore(), classStore, env: {}, load })
    assert.equal(other.body, html, url)
  }

  const drawn = fakeRes()
  let drew
  await handleOgImage(req('/api/pack-page?image=1&class=ab12cd34'), drawn, {
    store: memoryStore(),
    classStore,
    renderClass: (c) => ((drew = c), new Response(new Uint8Array([137, 80, 78, 71]))),
  })
  assert.equal(drawn.status, 200)
  assert.deepEqual(drew, { id: 'ab12cd34', name: 'EEE 207 · 300L <b>', ownerName: 'Chiamaka', members: 2, pack: 'Measurement – Study Guide' })
  const gone = fakeRes()
  await handleOgImage(req('/api/pack-page?image=1&class=zz99zz99'), gone, { store: memoryStore(), classStore })
  assert.equal(gone.headers.Location, '/og-image.jpg')
  // The picture names the class and its starter, and drops "– Study Guide".
  const text = JSON.stringify(classCardElement(drew))
  assert.match(text, /Started by Chiamaka · Measurement"/)
})
