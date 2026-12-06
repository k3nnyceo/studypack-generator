// The mind map of a study pack (src/components/MindMap.jsx): the topic in the
// middle, a branch for each module, and the module's key terms around it.
// Drawn on the device from the pack itself, so it costs no AI. A "link" joins
// a term to another module that mentions it, so students see how the topics
// connect.
//
// buildMap(guide, { stretch }) -> { root, modules, terms, links, bounds }
// `stretch` (1 or more) pulls the circle into a tall oval, to fill a phone.
//   root    { label, x, y }
//   modules [{ index, label, lines, x, y, angle }]
//   terms   [{ id, module, label, lines, definition, x, y }]
//   links   [{ term, module }]  term id -> index of the other module
//   bounds  { x, y, w, h } around everything, for fitting it on screen

const MODULE_RADIUS = 190
const TERM_RADIUS = 380
const RING_GAP = 95
const MAX_PER_RING = 6
const MAX_LINKS_PER_TERM = 2
const MAX_LINKS = 30
const LINE_CHARS = 16

// The pack's title without "– Study Guide" (or its topic, untitled).
export function rootLabel(guide) {
  const title = (guide.title ?? '').replace(/\s*[–—-]\s*study guide$/i, '').trim()
  return title || guide.topic?.trim() || 'Study pack'
}

// Up to `max` lines of about LINE_CHARS characters, broken between words, the
// last one cut with an ellipsis if the text is longer.
export function wrapLabel(text, max = 2, width = LINE_CHARS) {
  const words = String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
  const lines = []
  let line = ''
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (next.length <= width || !line) line = next
    else {
      lines.push(line)
      line = word
    }
  }
  if (line) lines.push(line)
  if (lines.length <= max) return lines.map((l) => (l.length > width + 6 ? `${l.slice(0, width + 5)}…` : l))
  const kept = lines.slice(0, max)
  const last = kept[max - 1]
  kept[max - 1] = `${last.length > width - 1 ? last.slice(0, width - 1) : last}…`
  return kept
}

const normal = (text) => ` ${String(text ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `

// The terms of a module: its key definitions, or, when it has none, its first
// key points, shortened.
function termsOf(module) {
  if (module.definitions?.length) return module.definitions.map((d) => ({ label: d.term, definition: d.definition }))
  return (module.keyPoints ?? []).slice(0, 4).map((point) => ({
    label: point.split(/\s+/).slice(0, 6).join(' ') + (point.split(/\s+/).length > 6 ? '…' : ''),
    definition: point,
  }))
}

// What a module says, for spotting the terms of other modules in it.
const textOf = (module) => normal([module.title, module.summary, ...(module.keyPoints ?? []), ...(module.definitions ?? []).map((d) => `${d.term} ${d.definition}`)].join(' '))

export function buildMap(guide, { stretch = 1 } = {}) {
  const list = guide.modules ?? []
  const n = Math.max(1, list.length)
  const root = { label: rootLabel(guide), lines: wrapLabel(rootLabel(guide), 4, 17), x: 0, y: 0 }
  const modules = []
  const terms = []
  // Each module gets an equal slice of the circle, starting at the top.
  const slice = (2 * Math.PI) / n
  list.forEach((module, i) => {
    const angle = -Math.PI / 2 + i * slice
    modules.push({ index: i, label: module.title, lines: wrapLabel(module.title, 3, 18), x: Math.cos(angle) * MODULE_RADIUS, y: Math.sin(angle) * MODULE_RADIUS * stretch, angle })
    const own = termsOf(module)
    // Terms fan out across most of the slice, in rings of up to MAX_PER_RING.
    const spread = Math.min(slice * 0.8, 1.6)
    own.forEach((term, j) => {
      const ring = Math.floor(j / MAX_PER_RING)
      const inRing = Math.min(MAX_PER_RING, own.length - ring * MAX_PER_RING)
      const k = j % MAX_PER_RING
      const step = inRing > 1 ? Math.min(spread / (inRing - 1), 0.42) : 0
      const offset = ring % 2 ? step / 2 : 0
      const a = angle + (k - (inRing - 1) / 2) * step + offset
      const r = TERM_RADIUS + ring * RING_GAP
      terms.push({ id: `m${i}-t${j}`, module: i, label: term.label, lines: wrapLabel(term.label), definition: term.definition, x: Math.cos(a) * r, y: Math.sin(a) * r * stretch })
    })
  })

  // A term links to another module that mentions it (by its full name, or the
  // same term defined there too).
  const texts = list.map(textOf)
  const links = []
  for (const term of terms) {
    const needle = normal(term.label).trim()
    if (needle.length < 4 || term.label.endsWith('…')) continue
    let count = 0
    for (let j = 0; j < list.length && count < MAX_LINKS_PER_TERM; j++) {
      // "standard" also finds "standards"; "standards" also finds "standard".
      const forms = [needle, needle.endsWith('s') ? needle.slice(0, -1) : `${needle}s`]
      if (j === term.module || !forms.some((f) => texts[j].includes(` ${f} `))) continue
      links.push({ term: term.id, module: j })
      count++
    }
  }
  // Too many lines say nothing: keep the terms linked to the fewest modules
  // (the most telling connections) first.
  links.sort((a, b) => links.filter((l) => l.term === a.term).length - links.filter((l) => l.term === b.term).length)
  const kept = links.slice(0, MAX_LINKS)

  return { root, modules, terms, links: kept, bounds: boundsOf([root, ...modules, ...terms], 110) }
}

// Box sizes from the label: about 8.4 units a character for modules (15px
// bold), 7 for terms (13px).
export const moduleBox = (m) => ({ w: Math.max(...m.lines.map((l) => l.length)) * 8.4 + 28, h: m.lines.length * 18 + 18 })
export const termBox = (t) => ({ w: Math.max(...t.lines.map((l) => l.length)) * 7 + 22, h: t.lines.length * 16 + 12 })
// A gentle curve from a to b, bowed towards the middle.
export const curve = (a, b, bow = 0.25) => {
  const cx = ((a.x + b.x) / 2) * (1 - bow)
  const cy = ((a.y + b.y) / 2) * (1 - bow)
  return `M${a.x},${a.y} Q${cx},${cy} ${b.x},${b.y}`
}

// The box around `nodes`, with room for their labels.
export function boundsOf(nodes, pad = 90) {
  const xs = nodes.map((p) => p.x)
  const ys = nodes.map((p) => p.y)
  const x = Math.min(...xs) - pad
  const y = Math.min(...ys) - pad
  return { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y }
}

// The view (a viewBox) that shows `box` in a `width`×`height` frame, centred.
export function fitView(box, width, height) {
  const scale = Math.max(box.w / width, box.h / height)
  const w = width * scale
  const h = height * scale
  return { x: box.x - (w - box.w) / 2, y: box.y - (h - box.h) / 2, w, h }
}
