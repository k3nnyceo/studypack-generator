import { Check, CircleCheck, CircleDot, CircleX, Eye, Loader2, PenLine, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { formatResetTime } from '../lib/billing.js'
import { formatMarks, markWrittenAnswer, MIN_ANSWER_CHARS } from '../lib/markAnswer.js'
import FilterChip from './FilterChip.jsx'
import NeoAvatar from './NeoAvatar.jsx'
import SignIn from './SignIn.jsx'
import SourceLink from './SourceLink.jsx'
import { Badge, Button } from './ui.jsx'

// Drafts and Neo's marking kept this visit, so leaving the Theory tab and
// coming back doesn't lose them (or charge again): question id -> { draft, result, markedDraft }.
const kept = new Map()

// Exam-style written questions ("Explain…", "Calculate…") with model answers
// and the points an examiner looks for. The student can draft an answer and
// have Neo mark it against those points (server/marking.js), or reveal the
// model answer and tick the points they covered for a self-marked score.
// `neo` is { signedIn, authReady, online, canUpgrade, onOpenPlans } when AI is
// on, else null (no marking). `allLabel` names the chip that shows every question.
export default function Theory({ items, modules, onStudied, neo = null, allLabel = 'All modules' }) {
  const [moduleFilter, setModuleFilter] = useState('all')
  const shown = items.filter((t) => moduleFilter === 'all' || t.moduleIndex === moduleFilter)

  if (items.length === 0) {
    return (
      <p className="rounded-2xl bg-white p-8 text-center text-stone-500 ring-1 ring-stone-200">
        This pack has no theory questions. Packs generated from now on include them.
      </p>
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="card overflow-hidden p-4 sm:p-5">
        <div className="-mr-4 flex gap-2 overflow-x-auto pr-10 pb-1 [scrollbar-width:none] [mask-image:linear-gradient(to_right,#000_calc(100%-3rem),transparent)] sm:-mr-5">
          <FilterChip active={moduleFilter === 'all'} onClick={() => setModuleFilter('all')}>
            {allLabel} <span className="tabular-nums opacity-70">{items.length}</span>
          </FilterChip>
          {modules.map((title, m) => {
            const count = items.filter((t) => t.moduleIndex === m).length
            if (!count) return null
            return (
              <FilterChip key={m} active={moduleFilter === m} onClick={() => setModuleFilter(m)} title={title}>
                <span className="max-w-48 truncate">{title}</span> <span className="tabular-nums opacity-70">{count}</span>
              </FilterChip>
            )
          })}
        </div>
      </div>

      <ol className="space-y-4">
        {shown.map((item) => (
          <TheoryQuestion key={item.id} item={item} number={items.indexOf(item) + 1} onStudied={onStudied} neo={neo} />
        ))}
      </ol>
    </div>
  )
}

function TheoryQuestion({ item, number, onStudied, neo }) {
  const saved = kept.get(item.id)
  const [draft, setDraft] = useState(saved?.draft ?? '')
  const [writing, setWriting] = useState(Boolean(saved?.draft))
  const [revealed, setRevealed] = useState(Boolean(saved?.result))
  const [ticked, setTicked] = useState(() => new Set())
  const [result, setResult] = useState(saved?.result ?? null)
  const [markedDraft, setMarkedDraft] = useState(saved?.markedDraft ?? '')
  const [marking, setMarking] = useState(false)
  const [error, setError] = useState(null)
  const [askSignIn, setAskSignIn] = useState(false)
  const abort = useRef(null)
  useEffect(() => () => abort.current?.abort(), [])
  useEffect(() => {
    kept.set(item.id, { draft, result, markedDraft })
  }, [item.id, draft, result, markedDraft])

  const points = item.markingPoints
  const covered = ticked.size
  const canMark = Boolean(neo) && points.length > 0
  const short = MIN_ANSWER_CHARS - draft.trim().length
  const changed = draft.trim() !== markedDraft

  const toggle = (i) =>
    setTicked((prev) => {
      const next = new Set(prev)
      if (next.has(i)) next.delete(i)
      else next.add(i)
      return next
    })

  async function mark() {
    if (!neo.signedIn) return setAskSignIn(true)
    const answer = draft.trim()
    setError(null)
    setMarking(true)
    abort.current = new AbortController()
    try {
      const marked = await markWrittenAnswer(item, answer, { signal: abort.current.signal })
      setResult(marked)
      setMarkedDraft(answer)
      if (!revealed) onStudied()
      setRevealed(true)
    } catch (err) {
      if (err.name === 'AbortError') return
      setError({ message: err.message, reason: err.reason, resetsAt: err.resetsAt })
    } finally {
      setMarking(false)
    }
  }

  const markButton = canMark && writing && (!result || changed) && (
    <Button size="sm" variant="primary" icon={marking ? Loader2 : Sparkles} onClick={mark} disabled={marking || short > 0 || !neo.online} aria-busy={marking}>
      {marking ? 'Marking…' : result ? 'Mark again' : 'Mark my answer'}
    </Button>
  )

  return (
    <li className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold tracking-wide text-stone-500 uppercase">{item.moduleTitle}</span>
        {item.marks && <Badge tone="brand">{item.marks} marks</Badge>}
        <SourceLink sourcePages={item.sourcePages} className="ml-auto" />
      </div>
      <h3 className="mt-2 text-lg leading-snug font-semibold text-stone-900">
        {number}. {item.question}
      </h3>

      {writing && (
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={6}
          placeholder="Write your answer as you would in the exam…"
          aria-label={`Your answer to question ${number}`}
          className="mt-4 w-full rounded-xl border border-stone-300 bg-white p-3 text-sm leading-relaxed focus:border-brand-500 focus:ring-2 focus:ring-brand-200 focus:outline-none"
        />
      )}

      {writing && canMark && (
        <div className="mt-2 space-y-2 text-xs text-stone-500" aria-live="polite">
          {short > 0 && draft.trim().length > 0 && <p>Write a little more, then Neo can mark it.</p>}
          {!neo.online && <p>Connect to have Neo mark your answer.</p>}
        </div>
      )}
      {askSignIn && !neo?.signedIn && (
        <div className="mt-3 space-y-2 rounded-xl bg-white p-4 text-stone-700 ring-1 ring-stone-200">
          <p className="font-semibold text-stone-900">Sign in and Neo will mark your answer</p>
          <div className="min-h-10">{neo.authReady && <SignIn text="continue_with" />}</div>
        </div>
      )}
      {error && (
        <div className="mt-3 text-sm text-rose-900" role="alert">
          <p>
            {error.message}
            {error.resetsAt && ` It refills at ${formatResetTime(error.resetsAt)}.`}
          </p>
          {error.reason && neo?.canUpgrade && (
            <Button size="sm" variant="primary" icon={Sparkles} onClick={neo.onOpenPlans} className="mt-2">
              See plans
            </Button>
          )}
        </div>
      )}

      {!revealed ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {!writing && (
            <Button size="sm" variant={canMark ? 'primary' : undefined} icon={PenLine} onClick={() => setWriting(true)}>
              {canMark ? 'Write it, Neo marks it' : 'Write my answer'}
            </Button>
          )}
          {markButton}
          <Button
            size="sm"
            variant={canMark ? undefined : 'primary'}
            icon={Eye}
            onClick={() => {
              setRevealed(true)
              onStudied()
            }}
          >
            Show model answer
          </Button>
        </div>
      ) : (
        <div className="animate-page-in mt-5 space-y-5">
          {markButton && <div>{markButton}</div>}
          {result && <Marking result={result} points={points} stale={changed} />}
          <div className="rounded-xl bg-stone-50 p-4 ring-1 ring-stone-200">
            <p className="text-xs font-semibold tracking-wide text-stone-500 uppercase">Model answer</p>
            <div className="mt-2 space-y-2 text-sm leading-relaxed text-stone-800">
              {item.modelAnswer.split(/\n{2,}/).map((para, i) => (
                <p key={i} className="whitespace-pre-line">
                  {para}
                </p>
              ))}
            </div>
          </div>
          {points.length > 0 && !result && (
            <div>
              <p className="text-sm font-semibold text-stone-900">Tick the points your answer covered</p>
              <ul className="mt-2 space-y-1.5">
                {points.map((point, i) => (
                  <li key={i}>
                    <label className="flex cursor-pointer items-start gap-3 rounded-lg p-2 text-sm text-stone-700 transition hover:bg-stone-50">
                      <input type="checkbox" checked={ticked.has(i)} onChange={() => toggle(i)} className="mt-0.5 size-4 accent-brand-600" />
                      <span>{point}</span>
                    </label>
                  </li>
                ))}
              </ul>
              <p className="mt-3 flex items-center gap-2 text-sm" role="status">
                <Check className="size-4 text-emerald-600" aria-hidden />
                <span className="font-semibold text-stone-900 tabular-nums">
                  {covered} of {points.length} points
                </span>
                {item.marks && (
                  <span className="text-stone-500">
                    · about {Math.round((covered / points.length) * item.marks)} of {item.marks} marks
                  </span>
                )}
              </p>
            </div>
          )}
        </div>
      )}
    </li>
  )
}

const VERDICTS = {
  full: { icon: CircleCheck, label: 'Got it', className: 'text-emerald-600' },
  partial: { icon: CircleDot, label: 'Partly', className: 'text-amber-600' },
  missing: { icon: CircleX, label: 'Missing', className: 'text-rose-600' },
}

// Neo's marking: the score, each marking point with what earned it or what
// was missing, then how to earn more.
function Marking({ result, points, stale }) {
  const share = result.outOf ? result.awarded / result.outOf : 0
  return (
    <div className="rounded-xl bg-white p-4 ring-1 ring-brand-200" aria-live="polite">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-stone-500">
        <NeoAvatar className="size-5 text-[10px]" />
        Neo marked your answer
      </p>
      <p className="mt-2 text-2xl font-bold text-stone-900 tabular-nums">
        {formatMarks(result.awarded)} <span className="text-base font-semibold text-stone-500">of {result.outOf} marks</span>
      </p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-stone-100" aria-hidden>
        <div className="h-full rounded-full bg-brand-600" style={{ width: `${Math.round(share * 100)}%` }} />
      </div>
      {stale && <p className="mt-2 text-xs text-amber-800">You’ve changed your answer since. Mark it again to update this.</p>}
      <ul className="mt-4 space-y-3">
        {result.points.map((p, i) => {
          const v = VERDICTS[p.verdict] ?? VERDICTS.missing
          return (
            <li key={i} className="flex gap-2.5 text-sm">
              <v.icon className={`mt-0.5 size-4 shrink-0 ${v.className}`} aria-hidden />
              <div className="min-w-0">
                <p className="font-semibold text-stone-900">
                  <span className="sr-only">{v.label}: </span>
                  {points[i]}
                </p>
                {p.note && <p className="mt-0.5 text-stone-600">{p.note}</p>}
              </div>
            </li>
          )
        })}
      </ul>
      {result.feedback && <p className="mt-4 text-sm leading-relaxed text-stone-700">{result.feedback}</p>}
      {result.nextStep && (
        <p className="mt-3 rounded-lg bg-brand-50 p-3 text-sm leading-relaxed text-brand-900">
          <span className="font-semibold">To earn more: </span>
          {result.nextStep}
        </p>
      )}
      <p className="mt-3 text-xs text-stone-500">Neo can make mistakes. Your lecturer’s marking guide may differ.</p>
    </div>
  )
}
