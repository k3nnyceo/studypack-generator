// The picture X, WhatsApp and others show for a shared pack link
// (/api/pack-page?image=1&pack=<id>, linked from server/packPage.js): 1200×630 PNG in
// StudyPack's colours, drawn with @vercel/og. X shows only the picture (no
// title) under a link, so the pack's name is in the picture itself.
import { readFileSync } from 'node:fs'
import { ImageResponse } from '@vercel/og'
import { coverColors } from '../src/lib/homeFeed.js'
import { packLabel } from '../src/lib/shareLinks.js'

// Plus Jakarta Sans (SIL Open Font License, server/fonts/OFL.txt) and the app icon.
const fontBold = readFileSync(new URL('./fonts/plus-jakarta-sans-latin-800-normal.woff', import.meta.url))
const fontSemi = readFileSync(new URL('./fonts/plus-jakarta-sans-latin-600-normal.woff', import.meta.url))
const icon = `data:image/png;base64,${readFileSync(new URL('../public/icon-512.png', import.meta.url)).toString('base64')}`

export const CARD_FONTS = [
  { name: 'Jakarta', data: fontBold, weight: 800, style: 'normal' },
  { name: 'Jakarta', data: fontSemi, weight: 600, style: 'normal' },
]

// A tiny createElement, so this file needs no JSX build step.
export const h = (type, style, ...children) => ({ type, props: { style: { display: 'flex', ...style }, children: children.flat().filter((c) => c !== null && c !== false) } })
export const img = (src, style) => ({ type: 'img', props: { src, style } })
export const STUDYPACK_ICON = icon

const clip = (text, max) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text)

// The card's layout, for a pack summary ({ course, title, topic, modules }).
export function packCardElement(pack) {
  const label = packLabel({ course: pack.course, title: pack.topic || pack.title })
  const topic = clip(pack.topic || pack.title || '', 70)
  const course = pack.course && pack.course !== label ? clip(pack.course.replace(/^[A-Z]{2,4} ?\d{3}[A-Z]?\s*[—:-]?\s*/, ''), 60) : ''
  const modules = pack.modules && !/module/i.test(topic) ? `${pack.modules} module${pack.modules === 1 ? '' : 's'} · ` : ''
  return h(
    'div',
    {
      width: '100%',
      height: '100%',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '64px 72px',
      background: 'linear-gradient(135deg, #8759ee 0%, #6231c4 55%, #43257f 100%)',
      color: '#ffffff',
      fontFamily: 'Jakarta',
    },
    h(
      'div',
      { alignItems: 'center', gap: 20 },
      img(icon, { width: 72, height: 72, borderRadius: 18 }),
      h('div', { fontSize: 36, fontWeight: 800 }, 'StudyPack'),
      h('div', { marginLeft: 'auto', padding: '10px 22px', borderRadius: 999, background: '#fde68a', color: '#43257f', fontSize: 26, fontWeight: 800 }, 'Free study pack'),
    ),
    h(
      'div',
      { flexDirection: 'column', gap: 12 },
      h('div', { fontSize: label.length > 14 ? 76 : 112, fontWeight: 800, lineHeight: 1.02, letterSpacing: -2 }, label),
      topic ? h('div', { fontSize: 44, fontWeight: 600, lineHeight: 1.2, color: 'rgba(255,255,255,0.92)' }, topic) : null,
      course ? h('div', { fontSize: 30, fontWeight: 600, color: 'rgba(255,255,255,0.7)' }, course) : null,
    ),
    h(
      'div',
      { alignItems: 'center', justifyContent: 'space-between', fontSize: 28, fontWeight: 600 },
      h('div', { color: 'rgba(255,255,255,0.88)' }, `${modules}Study guide · Flashcards · Quiz`),
      h('div', { color: 'rgba(255,255,255,0.7)' }, 'studypack-generator.vercel.app'),
    ),
  )
}

export const packCardImage = (pack) => new ImageResponse(packCardElement(pack), { width: 1200, height: 630, fonts: CARD_FONTS })

// A shared streak ({ streak, level, hours }, src/lib/shareLinks.js streakUrl).
export function streakCardElement({ streak, level, hours }) {
  const pill = (text) => h('div', { padding: '12px 26px', borderRadius: 999, background: 'rgba(255,255,255,0.16)', fontSize: 32, fontWeight: 700 }, text)
  return h(
    'div',
    {
      width: '100%',
      height: '100%',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '64px 72px',
      background: 'linear-gradient(135deg, #f59e0b 0%, #ea580c 38%, #6231c4 100%)',
      color: '#ffffff',
      fontFamily: 'Jakarta',
    },
    h('div', { alignItems: 'center', gap: 20 }, img(icon, { width: 72, height: 72, borderRadius: 18 }), h('div', { fontSize: 36, fontWeight: 800 }, 'StudyPack')),
    h(
      'div',
      { flexDirection: 'column', gap: 6 },
      h('div', { fontSize: 176, fontWeight: 800, lineHeight: 1, letterSpacing: -4 }, `${streak} day${streak === 1 ? '' : 's'}`),
      h('div', { fontSize: 52, fontWeight: 700, color: 'rgba(255,255,255,0.94)' }, 'in a row of studying'),
    ),
    h(
      'div',
      { alignItems: 'center', justifyContent: 'space-between' },
      h('div', { gap: 16 }, pill(`Level ${level}`), hours > 0 ? pill(`${hours} hour${hours === 1 ? '' : 's'} focused`) : null),
      h('div', { fontSize: 28, fontWeight: 600, color: 'rgba(255,255,255,0.8)' }, 'studypack-generator.vercel.app'),
    ),
  )
}

export const streakCardImage = (s) => new ImageResponse(streakCardElement(s), { width: 1200, height: 630, fonts: CARD_FONTS })

// A shared past-paper score ({ got, of, course }, src/lib/shareLinks.js
// paperScoreShare), on the course's cover colours as in the app.
export function scoreCardElement({ got, of, course }) {
  const [from, to] = coverColors(course || 'Paper')
  const pill = (text) => h('div', { padding: '12px 26px', borderRadius: 999, background: 'rgba(255,255,255,0.18)', fontSize: 32, fontWeight: 700 }, text)
  return h(
    'div',
    {
      width: '100%',
      height: '100%',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '64px 72px',
      background: `linear-gradient(135deg, ${from} 0%, ${to} 100%)`,
      color: '#ffffff',
      fontFamily: 'Jakarta',
    },
    h(
      'div',
      { alignItems: 'center', justifyContent: 'space-between' },
      h('div', { alignItems: 'center', gap: 20 }, img(icon, { width: 72, height: 72, borderRadius: 18 }), h('div', { fontSize: 36, fontWeight: 800 }, 'StudyPack')),
      course ? pill(course) : null,
    ),
    h(
      'div',
      { flexDirection: 'column', gap: 6 },
      h('div', { fontSize: 196, fontWeight: 800, lineHeight: 1, letterSpacing: -4 }, `${got}/${of}`),
      h('div', { fontSize: 52, fontWeight: 700, color: 'rgba(255,255,255,0.94)' }, `on ${course ? `${course} ` : ''}past questions`),
    ),
    h(
      'div',
      { alignItems: 'center', justifyContent: 'space-between', fontSize: 28, fontWeight: 600 },
      h('div', { color: 'rgba(255,255,255,0.88)' }, 'Worked answers for every question'),
      h('div', { color: 'rgba(255,255,255,0.75)' }, 'studypack-generator.vercel.app'),
    ),
  )
}

export const scoreCardImage = (s) => new ImageResponse(scoreCardElement(s), { width: 1200, height: 630, fonts: CARD_FONTS })

// An Exam prep link ({ name, about }, src/lib/mockLinks.js).
export function mockCardElement({ name, about }) {
  return h(
    'div',
    {
      width: '100%',
      height: '100%',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '64px 72px',
      background: 'linear-gradient(135deg, #8759ee 0%, #6231c4 55%, #43257f 100%)',
      color: '#ffffff',
      fontFamily: 'Jakarta',
    },
    h(
      'div',
      { alignItems: 'center', gap: 20 },
      img(icon, { width: 72, height: 72, borderRadius: 18 }),
      h('div', { fontSize: 36, fontWeight: 800 }, 'StudyPack'),
      h('div', { marginLeft: 'auto', padding: '10px 22px', borderRadius: 999, background: '#fde68a', color: '#43257f', fontSize: 26, fontWeight: 800 }, 'Free · No sign-up'),
    ),
    h(
      'div',
      { flexDirection: 'column', gap: 18 },
      h('div', { fontSize: name.length > 5 ? 82 : 108, fontWeight: 800, lineHeight: 1.02, letterSpacing: -3 }, `${name} practice mock`),
      h('div', { fontSize: 36, fontWeight: 600, color: 'rgba(255,255,255,0.88)' }, about),
    ),
    h(
      'div',
      { alignItems: 'center', justifyContent: 'space-between', fontSize: 28, fontWeight: 600 },
      h('div', { color: 'rgba(255,255,255,0.88)' }, 'Timed · Every answer explained'),
      h('div', { color: 'rgba(255,255,255,0.7)' }, 'studypack-generator.vercel.app'),
    ),
  )
}

export const mockCardImage = (m) => new ImageResponse(mockCardElement(m), { width: 1200, height: 630, fonts: CARD_FONTS })

// A class invite ({ name, ownerName, pack }, server/packPage.js classSummary).
// No member count: the picture is cached for a day, the count changes.
export function classCardElement({ name, ownerName, pack }) {
  const title = clip(name, 50)
  return h(
    'div',
    {
      width: '100%',
      height: '100%',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '64px 72px',
      background: 'linear-gradient(135deg, #8759ee 0%, #6231c4 55%, #43257f 100%)',
      color: '#ffffff',
      fontFamily: 'Jakarta',
    },
    h(
      'div',
      { alignItems: 'center', gap: 20 },
      img(icon, { width: 72, height: 72, borderRadius: 18 }),
      h('div', { fontSize: 36, fontWeight: 800 }, 'StudyPack'),
      h('div', { marginLeft: 'auto', padding: '10px 22px', borderRadius: 999, background: '#fde68a', color: '#43257f', fontSize: 26, fontWeight: 800 }, 'Class leaderboard'),
    ),
    h(
      'div',
      { flexDirection: 'column', gap: 14 },
      h('div', { fontSize: 34, fontWeight: 600, color: 'rgba(255,255,255,0.8)' }, 'You’re invited to join'),
      h('div', { fontSize: title.length > 18 ? 76 : 104, fontWeight: 800, lineHeight: 1.02, letterSpacing: -2 }, title),
      h('div', { fontSize: 34, fontWeight: 600, color: 'rgba(255,255,255,0.88)' }, clip(`Started by ${ownerName}${pack ? ` · ${pack.replace(/\s*[–—-]\s*study guide$/i, '')}` : ''}`, 64)),
    ),
    h(
      'div',
      { alignItems: 'center', justifyContent: 'space-between', fontSize: 28, fontWeight: 600 },
      h('div', { color: 'rgba(255,255,255,0.88)' }, 'Weekly points · Resets every Monday'),
      h('div', { color: 'rgba(255,255,255,0.7)' }, 'studypack-generator.vercel.app'),
    ),
  )
}

export const classCardImage = (c) => new ImageResponse(classCardElement(c), { width: 1200, height: 630, fonts: CARD_FONTS })
