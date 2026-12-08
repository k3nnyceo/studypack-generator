// A pack's mind map as a picture to share (MindMap.jsx's Share button): the
// pack's title on top, the whole map, and a StudyPack footer with the link.
// 1080×1350, so it fits WhatsApp, Status and Instagram. Always in the light
// colours, whatever theme the student uses. mapSvg() makes the SVG (plain
// text, so it can be tested); mapPng() draws it into a PNG in the browser.
import { boundsOf, buildMap, curve, fitView, moduleBox, rootLabel, termBox, wrapLabel } from './mindMap.js'

export const WIDTH = 1080
export const HEIGHT = 1350
const FONT = 'Arial, Helvetica, sans-serif'
// Light-theme colours of MindMap.jsx's palette (index.css, Tailwind).
const COLOURS = [
  { fill: '#f6f3ff', stroke: '#8759ee', line: '#a283f5', term: '#c3aefa' },
  { fill: '#fffbeb', stroke: '#f59e0b', line: '#fbbf24', term: '#fcd34d' },
  { fill: '#ecfdf5', stroke: '#10b981', line: '#34d399', term: '#6ee7b7' },
  { fill: '#f0f9ff', stroke: '#0ea5e9', line: '#38bdf8', term: '#7dd3fc' },
  { fill: '#fff1f2', stroke: '#f43f5e', line: '#fb7185', term: '#fda4af' },
  { fill: '#fff7ed', stroke: '#f97316', line: '#fb923c', term: '#fdba74' },
]
const colour = (i) => COLOURS[i % COLOURS.length]
const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const r = (n) => Math.round(n * 10) / 10

// The SVG text of the picture. `site` is the address shown in the footer.
export function mapSvg(guide, { site = 'studypack-generator.vercel.app' } = {}) {
  const map = buildMap(guide, { stretch: 1.1 })
  const area = { x: 20, y: 175, w: WIDTH - 40, h: 1040 }
  // A tighter margin than on screen: just room for the outer labels.
  const view = fitView(boundsOf([map.root, ...map.modules, ...map.terms], 80), area.w, area.h)
  const title = wrapLabel(rootLabel(guide), 2, 34)
  const course = (guide.course || '').toUpperCase()

  const out = []
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" font-family="${FONT}">`)
  out.push(`<rect width="${WIDTH}" height="${HEIGHT}" fill="#ffffff"/>`)
  // Title.
  if (course) out.push(`<text x="60" y="78" font-size="26" font-weight="700" fill="#7440df" letter-spacing="2">${esc(course.slice(0, 48))}</text>`)
  title.forEach((line, i) => out.push(`<text x="60" y="${course ? 132 + i * 50 : 100 + i * 50}" font-size="44" font-weight="800" fill="#1c1917">${esc(line)}</text>`))
  // The map, fitted into its area.
  out.push(`<svg x="${area.x}" y="${area.y}" width="${area.w}" height="${area.h}" viewBox="${r(view.x)} ${r(view.y)} ${r(view.w)} ${r(view.h)}">`)
  for (const m of map.modules) {
    out.push(`<path d="${curve(map.root, m, -0.15)}" fill="none" stroke="${colour(m.index).line}" stroke-width="5" stroke-linecap="round"/>`)
    for (const t of map.terms.filter((x) => x.module === m.index)) out.push(`<path d="${curve(m, t, 0.05)}" fill="none" stroke="${colour(m.index).term}" stroke-width="2"/>`)
  }
  for (const l of map.links) {
    const t = map.terms.find((x) => x.id === l.term)
    out.push(`<path d="${curve(t, map.modules[l.module], 0.55)}" fill="none" stroke="${colour(t.module).line}" stroke-width="1.5" stroke-dasharray="6 6" opacity="0.5"/>`)
  }
  for (const t of map.terms) {
    const b = termBox(t)
    out.push(`<rect x="${r(t.x - b.w / 2)}" y="${r(t.y - b.h / 2)}" width="${r(b.w)}" height="${b.h}" rx="${b.h / 2 > 18 ? 12 : b.h / 2}" fill="#ffffff" stroke="${colour(t.module).term}" stroke-width="1.5"/>`)
    t.lines.forEach((line, i) => out.push(`<text x="${r(t.x)}" y="${r(t.y + (i - (t.lines.length - 1) / 2) * 16 + 4.5)}" text-anchor="middle" font-size="13" font-weight="500" fill="#44403c">${esc(line)}</text>`))
  }
  for (const m of map.modules) {
    const b = moduleBox(m)
    out.push(`<rect x="${r(m.x - b.w / 2)}" y="${r(m.y - b.h / 2)}" width="${r(b.w)}" height="${b.h}" rx="14" fill="${colour(m.index).fill}" stroke="${colour(m.index).stroke}" stroke-width="2.5"/>`)
    m.lines.forEach((line, i) => out.push(`<text x="${r(m.x)}" y="${r(m.y + (i - (m.lines.length - 1) / 2) * 18 + 5)}" text-anchor="middle" font-size="15" font-weight="700" fill="#1c1917">${esc(line)}</text>`))
  }
  out.push(`<circle cx="0" cy="0" r="96" fill="#7440df"/>`)
  map.root.lines.forEach((line, i) => out.push(`<text x="0" y="${r((i - (map.root.lines.length - 1) / 2) * 19 + 6)}" text-anchor="middle" font-size="16" font-weight="800" fill="#ffffff">${esc(line)}</text>`))
  out.push('</svg>')
  // Footer.
  out.push(`<rect x="0" y="${HEIGHT - 120}" width="${WIDTH}" height="120" fill="#7440df"/>`)
  out.push(`<text x="60" y="${HEIGHT - 66}" font-size="34" font-weight="800" fill="#ffffff">StudyPack</text>`)
  out.push(`<text x="60" y="${HEIGHT - 30}" font-size="22" fill="#ede7fe">Mind maps, flashcards and quizzes from your own notes</text>`)
  out.push(`<text x="${WIDTH - 60}" y="${HEIGHT - 52}" text-anchor="end" font-size="24" font-weight="700" fill="#ffffff">${esc(site)}</text>`)
  out.push('</svg>')
  return out.join('\n')
}

// The picture as a PNG Blob (browser only), drawn at twice the size so the
// small labels stay sharp when zoomed in on a phone.
const SCALE = 2
export const mapPng = (guide, options) => imageFromSvg(mapSvg(guide, options), WIDTH, HEIGHT)

// Any SVG text drawn into an image Blob (browser only), at twice its size:
// a PNG, or a JPEG (`type`) where a gradient would make a PNG too heavy.
export async function imageFromSvg(svgText, width, height, type = 'image/png') {
  const svg = new Blob([svgText], { type: 'image/svg+xml' })
  const url = URL.createObjectURL(svg)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = width * SCALE
    canvas.height = height * SCALE
    canvas.getContext('2d').drawImage(img, 0, 0, width * SCALE, height * SCALE)
    return await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Couldn’t make the picture.'))), type, 0.9))
  } finally {
    URL.revokeObjectURL(url)
  }
}

// A file name from the pack's title: "Concept of Measurement Systems" ->
// "concept-of-measurement-systems-mind-map.png".
export const mapFileName = (guide) =>
  `${
    (guide.title ?? 'study-pack')
      .replace(/\s*[–—-]\s*study guide$/i, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'study-pack'
  }-mind-map.png`
