// Link previews for shared packs, streaks and class invites. A pack link
// (/?pack=<id>, src/lib/shareLinks.js), a streak (/?streak=…), a past-paper
// score (/?score=…) or a class invite
// (/?class=<id>, src/lib/classes.js) is sent here by middleware.js on Vercel
// (and by server/index.js locally):
//
//   GET /api/pack-page?pack=<id>          the app's page with that pack's title,
//                                         description and picture in its preview tags
//   GET /api/pack-page?image=1&pack=<id>  the picture: a 1200×630 PNG (server/shareCard.js)
//   (and the same with streak=…, score=…, class=<id> or mock=jamb in place of pack)
//
// Both are one Vercel function (api/pack-page.js): the Hobby plan allows 12.
//
// The page is the same app, so visitors get StudyPack as usual; only what
// X, WhatsApp and others show under the link changes. An unknown pack gets
// the normal page and picture.
import { readFile } from 'node:fs/promises'
import { siteUrl } from './billing.js'
import { sendJson } from './http.js'
import { classCardImage, mockCardImage, packCardImage, scoreCardImage, streakCardImage } from './shareCard.js'
import { packSummary } from './shared.js'
import { CLASS_ID } from '../src/lib/classBoard.js'
import { MOCKS, readMockParam } from '../src/lib/mockLinks.js'
import { packLabel, readScoreParams, readStreakParams } from '../src/lib/shareLinks.js'

const escapeAttr = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

// The built page. Locally it's dist/index.html; on Vercel the function can't
// see the static files, so it fetches the site's own page (kept for a while).
let cached = null
export async function loadIndexHtml(origin, { fetchImpl = fetch, now = Date.now } = {}) {
  if (cached && cached.origin === origin && now() - cached.at < 5 * 60 * 1000) return cached.html
  let html
  try {
    html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8')
  } catch {
    const res = await fetchImpl(`${origin}/index.html`, { headers: { Accept: 'text/html' } })
    if (!res.ok) throw new Error(`index.html answered ${res.status}`)
    html = await res.text()
  }
  cached = { origin, html, at: now() }
  return html
}

// The page with a pack's preview tags in place of the site's.
export function withPackPreview(html, pack, origin) {
  const label = packLabel({ course: pack.course, title: pack.topic || pack.title })
  const topic = pack.topic || pack.title || ''
  const title = `${label}: free study pack${topic && topic !== label ? ` · ${topic}` : ''} | StudyPack`
  const description = `Study guide, worked examples, flashcards and a quiz for ${pack.course || pack.title || label}. Free on StudyPack.`
  const url = `${origin}/?pack=${pack.id}`
  const image = `${origin}/api/pack-page?image=1&pack=${pack.id}`
  const set = (pattern, value) => {
    html = html.replace(pattern, (_m, start, end) => `${start}${escapeAttr(value)}${end}`)
  }
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${escapeAttr(title)}</title>`)
  set(/(<meta name="description" content=")[^"]*(")/, description)
  set(/(<meta property="og:title" content=")[^"]*(")/, title)
  set(/(<meta property="og:description" content=")[^"]*(")/, description)
  set(/(<meta property="og:url" content=")[^"]*(")/, url)
  set(/(<meta property="og:image" content=")[^"]*(")/, image)
  set(/(<meta property="og:image:alt" content=")[^"]*(")/, `${label} study pack on StudyPack`)
  set(/(<meta name="twitter:title" content=")[^"]*(")/, title)
  set(/(<meta name="twitter:description" content=")[^"]*(")/, description)
  set(/(<meta name="twitter:image" content=")[^"]*(")/, image)
  return html
}

const packIdOf = (req) => new URL(req.url, 'http://localhost').searchParams.get('pack')
const streakOf = (req) => readStreakParams(new URL(req.url, 'http://localhost').searchParams)

// The page with a shared streak's preview tags (/?streak=&level=&h=).
export function withStreakPreview(html, s, origin) {
  const title = `${s.streak} days in a row studying on StudyPack | StudyPack`
  const description = 'StudyPack turns lecture notes into study guides, flashcards and quizzes, and keeps you studying every day. Free to try.'
  const query = `streak=${s.streak}&level=${s.level}${s.hours ? `&h=${s.hours}` : ''}`
  const image = `${origin}/api/pack-page?image=1&${query}`
  const set = (pattern, value) => {
    html = html.replace(pattern, (_m, start, end) => `${start}${escapeAttr(value)}${end}`)
  }
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${escapeAttr(title)}</title>`)
  set(/(<meta name="description" content=")[^"]*(")/, description)
  set(/(<meta property="og:title" content=")[^"]*(")/, title)
  set(/(<meta property="og:description" content=")[^"]*(")/, description)
  set(/(<meta property="og:url" content=")[^"]*(")/, `${origin}/?${query}`)
  set(/(<meta property="og:image" content=")[^"]*(")/, image)
  set(/(<meta property="og:image:alt" content=")[^"]*(")/, `A ${s.streak}-day study streak on StudyPack, level ${s.level}`)
  set(/(<meta name="twitter:title" content=")[^"]*(")/, title)
  set(/(<meta name="twitter:description" content=")[^"]*(")/, description)
  set(/(<meta name="twitter:image" content=")[^"]*(")/, image)
  return html
}

const scoreOf = (req) => readScoreParams(new URL(req.url, 'http://localhost').searchParams)

// The page with a shared past-paper score's preview tags (/?score=&of=&c=,
// and &paper=<id> for a bank paper, which the app then opens).
export function withScorePreview(html, s, origin, paperId = '') {
  const what = `${s.course ? `${s.course} ` : ''}past questions`
  const title = `${s.got}/${s.of} on ${what} | StudyPack`
  const description = 'Past questions and practice papers with a worked answer for every question, for Nigerian university courses. Free on StudyPack.'
  const query = `score=${s.got}&of=${s.of}${s.course ? `&c=${encodeURIComponent(s.course)}` : ''}`
  const image = `${origin}/api/pack-page?image=1&${query}`
  const paper = /^[a-z0-9]{6,24}$/.test(paperId) ? `&paper=${paperId}` : ''
  const set = (pattern, value) => {
    html = html.replace(pattern, (_m, start, end) => `${start}${escapeAttr(value)}${end}`)
  }
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${escapeAttr(title)}</title>`)
  set(/(<meta name="description" content=")[^"]*(")/, description)
  set(/(<meta property="og:title" content=")[^"]*(")/, title)
  set(/(<meta property="og:description" content=")[^"]*(")/, description)
  set(/(<meta property="og:url" content=")[^"]*(")/, `${origin}/?${query}${paper}`)
  set(/(<meta property="og:image" content=")[^"]*(")/, image)
  set(/(<meta property="og:image:alt" content=")[^"]*(")/, `A score of ${s.got} out of ${s.of} on ${what}, on StudyPack`)
  set(/(<meta name="twitter:title" content=")[^"]*(")/, title)
  set(/(<meta name="twitter:description" content=")[^"]*(")/, description)
  set(/(<meta name="twitter:image" content=")[^"]*(")/, image)
  return html
}

// A class invite: its name, who started it and how many have joined (the same
// as the app shows before sign-in, server/classes.js classPreview). The board
// itself stays private.
const classIdOf = (req) => {
  const id = new URL(req.url, 'http://localhost').searchParams.get('class')
  return CLASS_ID.test(id ?? '') ? id : null
}
export async function classSummary(classStore, id) {
  if (!classStore || !id) return null
  const c = await classStore.getClass(id)
  if (!c) return null
  return { id: c.id, name: c.name, ownerName: c.ownerName, members: await classStore.memberCount(c.id), pack: c.pack?.title ?? '' }
}

// The page with a class invite's preview tags.
export function withClassPreview(html, c, origin) {
  const title = `Join ${c.name} on StudyPack`
  const joined = `${c.members} ${c.members === 1 ? 'student has' : 'students have'} joined`
  const description = `${c.ownerName} started a weekly study leaderboard for ${c.name}. ${joined}. Focus time, quizzes and flashcards earn points, and it's free.`
  const image = `${origin}/api/pack-page?image=1&class=${c.id}`
  const set = (pattern, value) => {
    html = html.replace(pattern, (_m, start, end) => `${start}${escapeAttr(value)}${end}`)
  }
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${escapeAttr(title)}</title>`)
  set(/(<meta name="description" content=")[^"]*(")/, description)
  set(/(<meta property="og:title" content=")[^"]*(")/, title)
  set(/(<meta property="og:description" content=")[^"]*(")/, description)
  set(/(<meta property="og:url" content=")[^"]*(")/, `${origin}/?class=${c.id}&ref=class`)
  set(/(<meta property="og:image" content=")[^"]*(")/, image)
  set(/(<meta property="og:image:alt" content=")[^"]*(")/, `${c.name}: a class leaderboard on StudyPack`)
  set(/(<meta name="twitter:title" content=")[^"]*(")/, title)
  set(/(<meta name="twitter:description" content=")[^"]*(")/, description)
  set(/(<meta name="twitter:image" content=")[^"]*(")/, image)
  return html
}

// The page with an Exam prep link's preview tags (/?mock=jamb).
const mockOf = (req) => readMockParam(new URL(req.url, 'http://localhost').searchParams)
export function withMockPreview(html, exam, origin) {
  const { name } = MOCKS[exam]
  const title = `Free ${name} practice mock | StudyPack`
  const description = `Sit a short timed ${name} practice mock. See your score, learn from every answer and practise the topics you missed. Free, no sign-up.`
  const image = `${origin}/api/pack-page?image=1&mock=${exam}`
  const set = (pattern, value) => {
    html = html.replace(pattern, (_m, start, end) => `${start}${escapeAttr(value)}${end}`)
  }
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${escapeAttr(title)}</title>`)
  set(/(<meta name="description" content=")[^"]*(")/, description)
  set(/(<meta property="og:title" content=")[^"]*(")/, title)
  set(/(<meta property="og:description" content=")[^"]*(")/, description)
  set(/(<meta property="og:url" content=")[^"]*(")/, `${origin}/?mock=${exam}`)
  set(/(<meta property="og:image" content=")[^"]*(")/, image)
  set(/(<meta property="og:image:alt" content=")[^"]*(")/, `Free ${name} practice mock on StudyPack`)
  set(/(<meta name="twitter:title" content=")[^"]*(")/, title)
  set(/(<meta name="twitter:description" content=")[^"]*(")/, description)
  set(/(<meta name="twitter:image" content=")[^"]*(")/, image)
  return html
}

export async function handlePackPage(req, res, { store, classStore, env = process.env, load = loadIndexHtml } = {}) {
  const origin = siteUrl(req, env)
  let html
  try {
    html = await load(origin)
  } catch (err) {
    console.error('[pack-page]', err.message)
    // Without the page, send the visitor to the app itself.
    res.writeHead(302, { Location: `/#/explore` })
    return res.end()
  }
  const mock = mockOf(req)
  const streak = streakOf(req)
  const score = streak ? null : scoreOf(req)
  const classId = streak || score ? null : classIdOf(req)
  const group = classId ? await classSummary(classStore, classId).catch(() => null) : null
  const pack = streak || score || classId ? null : await packSummary(store, packIdOf(req)).catch(() => null)
  const paperId = new URL(req.url, 'http://localhost').searchParams.get('paper') ?? ''
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=600' })
  res.end(
    streak
      ? withStreakPreview(html, streak, origin)
      : score
        ? withScorePreview(html, score, origin, paperId)
        : group
          ? withClassPreview(html, group, origin)
          : pack
            ? withPackPreview(html, pack, origin)
            : mock
              ? withMockPreview(html, mock, origin)
              : html,
  )
}

export async function handleOgImage(req, res, { store, classStore, render = packCardImage, renderStreak = streakCardImage, renderClass = classCardImage, renderScore = scoreCardImage, renderMock = mockCardImage } = {}) {
  const streak = streakOf(req)
  if (streak) return sendPng(res, () => renderStreak(streak))
  const score = scoreOf(req)
  if (score) return sendPng(res, () => renderScore(score))
  const classId = classIdOf(req)
  if (classId) {
    const group = await classSummary(classStore, classId).catch(() => null)
    if (group) return sendPng(res, () => renderClass(group))
    res.writeHead(302, { Location: '/og-image.jpg' })
    return res.end()
  }
  const pack = await packSummary(store, packIdOf(req)).catch(() => null)
  if (!pack) {
    const mock = mockOf(req)
    if (mock) return sendPng(res, () => renderMock(MOCKS[mock]))
    res.writeHead(302, { Location: '/og-image.jpg' })
    return res.end()
  }
  return sendPng(res, () => render(pack))
}

async function sendPng(res, draw) {
  try {
    const png = Buffer.from(await draw().arrayBuffer())
    res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': png.length, 'Cache-Control': 'public, max-age=86400, s-maxage=86400' })
    res.end(png)
  } catch (err) {
    console.error('[og]', err.message)
    sendJson(res, 500, { error: 'Couldn’t draw the picture.' })
  }
}
