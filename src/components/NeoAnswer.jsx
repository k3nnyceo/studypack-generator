import { BookMarked, BookOpenText } from 'lucide-react'
import { Fragment } from 'react'
import { Rich } from './source/Blocks.jsx'

// An answer: "#" headings, "- " and "1." lists, paragraphs, **bold**, $maths$,
// and [[Page 4]] citations as chips that open the page in the viewer. Lines
// are grouped one by one, since answers often put a list straight under a line.
const HEADING = /^\s*#{1,6}\s+/
const BULLET = /^\s*[-*•]\s+/
const NUMBERED = /^\s*\d+[.)]\s+/

export function AnswerText({ text, source, onOpenSource, packs, library }) {
  const groups = []
  for (const line of text.trim().split('\n')) {
    const kind = !line.trim() ? 'gap' : HEADING.test(line) ? 'heading' : BULLET.test(line) ? 'ul' : NUMBERED.test(line) ? 'ol' : 'p'
    const last = groups.at(-1)
    if (kind === 'gap') groups.push({ kind })
    else if (last?.kind === kind && kind !== 'heading') last.lines.push(line)
    else groups.push({ kind, lines: [line] })
  }
  const inline = (line, strip) => <Inline text={line.replace(strip, '')} source={source} onOpenSource={onOpenSource} packs={packs} library={library} />
  return groups.map((g, i) => {
    if (g.kind === 'gap') return null
    if (g.kind === 'heading') {
      return (
        <p key={i} className="mt-3 mb-1 font-bold text-stone-900 first:mt-0">
          {inline(g.lines[0], HEADING)}
        </p>
      )
    }
    if (g.kind === 'ul' || g.kind === 'ol') {
      const List = g.kind
      const strip = g.kind === 'ul' ? BULLET : NUMBERED
      return (
        <List key={i} className={`my-1.5 space-y-1 pl-5 ${g.kind === 'ul' ? 'list-disc' : 'list-decimal'}`}>
          {g.lines.map((l, j) => (
            <li key={j}>{inline(l, strip)}</li>
          ))}
        </List>
      )
    }
    return (
      <p key={i} className="my-1.5 first:mt-0">
        {g.lines.map((l, j) => (
          <Fragment key={j}>
            {j > 0 && <br />}
            {inline(l, /^$/)}
          </Fragment>
        ))}
      </p>
    )
  })
}

// Also takes "[[Pack 1, Module 5]]", which answers sometimes write.
const CITATION = /\[\[(Page|Slide|Section|Pack) (\d+)(?:,[^\]]{0,40})?\]\]/g
const chip =
  'mx-0.5 inline-flex translate-y-[-1px] items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 align-middle text-[11px] font-semibold text-brand-700 ring-1 ring-brand-200 transition hover:bg-brand-100'

// A [[Pack N]] citation: the pack's title, opening it.
function PackChip({ n, packs, library }) {
  const entry = library?.entries.find((e) => e.id === packs?.[n])
  if (!entry) return null
  return (
    <button type="button" onClick={() => library.onOpenPack(entry)} className={`${chip} max-w-[14rem]`} aria-label={`Open ${entry.title}`} title={entry.title}>
      <BookMarked className="size-3 shrink-0" strokeWidth={2.5} aria-hidden />
      <span className="truncate">{entry.title}</span>
    </button>
  )
}

function Inline({ text, source, onOpenSource, packs, library }) {
  const parts = []
  let last = 0
  for (const m of text.matchAll(CITATION)) {
    if (m.index > last) parts.push(text.slice(last, m.index))
    parts.push({ unit: m[1], n: Number(m[2]) })
    last = m.index + m[0].length
  }
  if (last < text.length) parts.push(text.slice(last))
  return parts.map((part, i) =>
    typeof part === 'string' ? (
      <Bold key={i} text={part} />
    ) : part.unit === 'Pack' ? (
      <PackChip key={i} n={part.n} packs={packs} library={library} />
    ) : source ? (
      <button
        key={i}
        type="button"
        onClick={() => onOpenSource([part.n])}
        className={chip}
        aria-label={`Open ${part.unit.toLowerCase()} ${part.n}`}
      >
        <BookOpenText className="size-3" strokeWidth={2.5} aria-hidden />
        {part.unit === 'Slide' ? 'Slide' : part.unit === 'Section' ? 'Part' : 'p.'} {part.n}
      </button>
    ) : (
      <span key={i} className="text-xs font-semibold text-stone-500">
        ({part.unit} {part.n})
      </span>
    ),
  )
}

// **bold** and *italic* (a short run of words, never inside $maths$).
const EMPHASIS = /(\*\*[^*]+\*\*|(?<![\w*$])\*[A-Za-z][^*$\n]{0,80}?\*(?![\w*]))/g

function Bold({ text }) {
  return text.split(EMPHASIS).map((piece, i) =>
    /^\*\*[^*]+\*\*$/.test(piece) ? (
      <strong key={i} className="font-semibold text-stone-900">
        <Rich text={piece.slice(2, -2)} />
      </strong>
    ) : /^\*[^*]+\*$/.test(piece) ? (
      <em key={i}>
        <Rich text={piece.slice(1, -1)} />
      </em>
    ) : (
      <Rich key={i} text={piece} />
    ),
  )
}
