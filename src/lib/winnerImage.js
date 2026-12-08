// Last week's class winner as a picture to post (ClassBoard.jsx's "Share
// picture"): the class, the winner and their points, the next two places,
// and a footer saying the new week has started. 1080×1350, so it fits
// WhatsApp Status and chats. winnerSvg() makes the SVG (plain text, so it can
// be tested); winnerJpeg() draws it into a JPEG in the browser (a PNG of
// the gradient is about 5 MB, too heavy to post on mobile data).
import { imageFromSvg } from './mindMapImage.js'

export const WIDTH = 1080
export const HEIGHT = 1350
const FONT = 'Arial, Helvetica, sans-serif'
const WEEK = 7 * 24 * 60 * 60 * 1000
const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const clip = (text, max) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text)
const short = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' })

// Words into at most `lines` lines of about `width` characters.
function wrap(text, lines, width) {
  const out = []
  let line = ''
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    if (line && (line + ' ' + word).length > width) {
      out.push(line)
      line = word
    } else line = line ? `${line} ${word}` : word
  }
  if (line) out.push(line)
  if (out.length > lines) out.splice(lines - 1, out.length, clip(out.slice(lines - 1).join(' '), width))
  return out.map((l) => clip(l, width + 2))
}

// `top` is last week's places from the server ([{ place, name, points }],
// best first, only students who scored). `week` is this week ({ start }).
export function winnerSvg({ className, top, week, site = 'studypack-generator.vercel.app' }) {
  const winners = top.filter((t) => t.place === 1)
  const rest = top.filter((t) => t.place > 1).slice(0, 3)
  const names = winners.map((w) => w.name).join(' & ')
  const nameLines = wrap(names, 2, 16)
  const nameSize = nameLines.length > 1 || names.length > 12 ? 92 : 118
  const classLines = wrap(className, 2, 26)
  const lastWeek = week ? `${short.format(week.start - WEEK)} – ${short.format(week.start - 1)}` : ''

  const out = []
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" font-family="${FONT}">`)
  out.push(
    '<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8759ee"/><stop offset="0.55" stop-color="#6231c4"/><stop offset="1" stop-color="#43257f"/></linearGradient></defs>',
  )
  out.push(`<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#bg)"/>`)

  // The class and the week.
  out.push(`<text x="80" y="120" font-size="28" font-weight="700" fill="#fde68a" letter-spacing="3">CLASS LEADERBOARD</text>`)
  classLines.forEach((line, i) => out.push(`<text x="80" y="${190 + i * 64}" font-size="56" font-weight="800" fill="#ffffff">${esc(line)}</text>`))
  let y = 190 + classLines.length * 64
  if (lastWeek) out.push(`<text x="80" y="${y}" font-size="30" fill="#ede7fe">Last week · ${esc(lastWeek)}</text>`)

  // The winner: a crown, the name(s), the points.
  y += 110
  const cx = WIDTH / 2
  out.push(
    `<path d="M${cx - 90} ${y + 90} L${cx - 110} ${y} L${cx - 50} ${y + 45} L${cx} ${y - 20} L${cx + 50} ${y + 45} L${cx + 110} ${y} L${cx + 90} ${y + 90} Z" fill="#fbbf24" stroke="#fde68a" stroke-width="6" stroke-linejoin="round"/>`,
  )
  for (const dx of [-110, 0, 110]) out.push(`<circle cx="${cx + dx}" cy="${dx ? y : y - 20}" r="14" fill="#fde68a"/>`)
  y += 175
  out.push(`<text x="${cx}" y="${y}" text-anchor="middle" font-size="32" font-weight="700" fill="#fde68a" letter-spacing="4">${winners.length > 1 ? 'TOP OF THE CLASS' : 'LAST WEEK’S WINNER'}</text>`)
  y += 20
  nameLines.forEach((line, i) => out.push(`<text x="${cx}" y="${y + (i + 1) * (nameSize + 6)}" text-anchor="middle" font-size="${nameSize}" font-weight="800" fill="#ffffff">${esc(line)}</text>`))
  y += nameLines.length * (nameSize + 6) + 75
  out.push(`<text x="${cx}" y="${y}" text-anchor="middle" font-size="52" font-weight="800" fill="#fde68a">${winners[0]?.points ?? 0} points</text>`)

  // The next places.
  if (rest.length) {
    y += 50
    const rowH = 76
    out.push(`<rect x="80" y="${y}" width="${WIDTH - 160}" height="${rest.length * rowH + 24}" rx="28" fill="#ffffff" fill-opacity="0.12"/>`)
    rest.forEach((r, i) => {
      const ry = y + 12 + i * rowH + rowH / 2 + 12
      out.push(`<text x="130" y="${ry}" font-size="34" font-weight="800" fill="#fde68a">${r.place}</text>`)
      out.push(`<text x="190" y="${ry}" font-size="36" font-weight="700" fill="#ffffff">${esc(clip(r.name, 22))}</text>`)
      out.push(`<text x="${WIDTH - 130}" y="${ry}" text-anchor="end" font-size="32" fill="#ede7fe">${r.points} pts</text>`)
    })
  }

  // Footer.
  out.push(`<rect x="0" y="${HEIGHT - 150}" width="${WIDTH}" height="150" fill="#2b1857" fill-opacity="0.55"/>`)
  out.push(`<text x="80" y="${HEIGHT - 88}" font-size="34" font-weight="800" fill="#ffffff">New week, back to zero. Anyone can win.</text>`)
  out.push(`<text x="80" y="${HEIGHT - 42}" font-size="26" fill="#ede7fe">StudyPack · ${esc(site)}</text>`)
  out.push('</svg>')
  return out.join('\n')
}

export const winnerJpeg = (options) => imageFromSvg(winnerSvg(options), WIDTH, HEIGHT, 'image/jpeg')

export const winnerFileName = (className) =>
  `${
    String(className)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50) || 'class'
  }-winner.jpg`
