import { ArrowLeft, BookMarked, Building2, Camera, Check, CheckCircle2, FileQuestion, Lightbulb, Loader2, NotebookPen, Play, RotateCcw, Sparkles, Trash2, Upload, Users, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { courseCode, coverColors } from '../lib/homeFeed.js'
import { paperKey, readPaper, rememberPaper, savePaper } from '../lib/resume.js'
import { formatResetTime } from '../lib/billing.js'
import { MAX_PAPER_PAGES, packToRevise, paperPages, pendingSolve, readSolved, removeSolved, saveSolved, solvePaper, solveQuestion, updateSolved, waitForSolve } from '../lib/pastQuestions.js'
import { fetchPaper } from '../lib/paperBank.js'
import { buzz, pop } from '../lib/feel.js'
import { paperScoreShare } from '../lib/shareLinks.js'
import { BankPaperBar, BankSearch, ShareToBank } from './PaperBank.jsx'
import SnapQuestion from './SnapQuestion.jsx'
import NeoAvatar from './NeoAvatar.jsx'
import ShareMenu from './ShareMenu.jsx'
import ConfirmSheet from './ConfirmSheet.jsx'
import SignIn from './SignIn.jsx'
import { Rich } from './source/Blocks.jsx'
import { Badge, Button, Eyebrow, SkeletonPage } from './ui.jsx'

const savedDate = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

// "Solve past questions" (src/lib/pastQuestions.js): upload a past exam paper,
// Neo solves every question with working, and solved papers stay on this
// device. `entries` (the library) suggest a pack to revise each topic from.
// Below, the past-paper bank (src/components/PaperBank.jsx): solved papers
// students shared, found by course. `paperId` opens one from a shared link.
export default function PastQuestions({ signedIn, authReady, online, entries, canUpgrade, onOpenPlans, onOpenPack, paperId, onPaperOpened, inviteCode }) {
  const [papers, setPapers] = useState(readSolved)
  const [openId, setOpenId] = useState(null)
  // Bumped by the "Share to the bank" nudge on a finished paper, to open the form.
  const [shareNonce, setShareNonce] = useState(0)
  // A paper from the bank being read: { status: 'loading' | 'ready' | 'error', paper?, error? }
  const [bank, setBank] = useState(null)
  // A paper still being solved from before (a reload, or the screen left)
  // shows as being solved straight away, and is waited for below.
  const [resume] = useState(pendingSolve)
  // null | { stage: 'pages' | 'solving', done?, total?, pages?, started }
  const [status, setStatus] = useState(() => (resume ? { stage: 'solving', pages: resume.pages, single: resume.single, started: resume.startedAt } : null))
  // What to add: one question (a photo or typed) or a whole paper.
  const [mode, setMode] = useState('one')
  const [error, setError] = useState(null)
  const abort = useRef(null)
  const input = useRef(null)

  // Runs `work` (preparing and/or waiting), then opens the solved paper.
  async function finish(work) {
    setError(null)
    abort.current = new AbortController()
    const { signal } = abort.current
    try {
      const paper = await work(signal)
      const next = saveSolved(paper)
      setPapers(next)
      setOpenId(next[0].id)
    } catch (err) {
      if (err.name !== 'AbortError') setError({ message: err.message, reason: err.reason, resetsAt: err.resetsAt })
    } finally {
      if (signal.reason !== 'leaving') {
        setStatus(null)
        abort.current = null
      }
      if (input.current) input.current.value = ''
    }
  }

  function solve(files) {
    if (!files?.length) return
    const started = Date.now()
    setStatus({ stage: 'pages', done: 0, total: 0, started })
    finish(async (signal) => {
      const { fileName, images } = await paperPages(files, { onProgress: ({ done, total }) => setStatus({ stage: 'pages', done, total, started }) })
      setStatus({ stage: 'solving', pages: images.length, started })
      return solvePaper({ fileName, images, signal })
    })
  }

  function solveOne({ file, text, focus }) {
    const started = Date.now()
    setStatus({ stage: file ? 'pages' : 'solving', single: true, done: 0, total: 0, started })
    finish(async (signal) => {
      const image = file ? (await paperPages([file])).images[0] : null
      setStatus({ stage: 'solving', single: true, started })
      return solveQuestion({ image, text, focus, signal })
    })
  }

  const finishRef = useRef(finish)
  useEffect(() => {
    if (resume) finishRef.current((signal) => waitForSolve(resume, { signal }))
    // Leaving the screen only stops waiting; the paper is picked up next time.
    return () => abort.current?.abort('leaving')
  }, [resume])

  async function openBank(id) {
    setBank({ status: 'loading' })
    window.scrollTo({ top: 0 })
    try {
      setBank({ status: 'ready', paper: await fetchPaper(id) })
    } catch (err) {
      setBank({ status: 'error', error: err.message })
    }
  }
  const openBankRef = useRef(openBank)
  const openOwnRef = useRef((id) => {
    setBank(null)
    setOpenId(id)
    window.scrollTo({ top: 0 })
  })
  // An open paper is its own step in the browser history, so Back (the
  // header arrow, or the phone's back button) returns to the list of papers.
  const paperOpen = Boolean(bank) || papers.some((p) => p.id === openId)
  useEffect(() => {
    if (!paperOpen) return
    if (!window.history.state?.paperOpen) {
      window.history.pushState({ ...window.history.state, paperOpen: true, depth: (window.history.state?.depth ?? 0) + 1 }, '')
    }
    function onPopState(e) {
      if (e.state?.paperOpen) return
      setBank(null)
      setOpenId(null)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [paperOpen])
  // "All papers" steps back through that history entry when there is one.
  const closePaper = () => {
    if (window.history.state?.paperOpen) window.history.back()
    else {
      setBank(null)
      setOpenId(null)
    }
  }
  const openedRef = useRef(onPaperOpened)
  useEffect(() => {
    if (!paperId) return
    // 'own:<id>' is one of the student's own papers (from "Pick up where you left off").
    if (paperId.startsWith('own:')) openOwnRef.current(paperId.slice(4))
    else openBankRef.current(paperId)
    openedRef.current?.()
  }, [paperId])

  if (bank) {
    if (bank.status !== 'ready') {
      return (
        <div className="mx-auto max-w-3xl space-y-6">
          <Button size="sm" variant="ghost" icon={ArrowLeft} onClick={closePaper}>
            All papers
          </Button>
          {bank.status === 'loading' ? (
            <SkeletonPage label="Opening the paper" rows={4} />
          ) : (
            <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200" role="alert">
              {bank.error}
            </p>
          )}
        </div>
      )
    }
    const mine = papers.find((p) => p.bankId === bank.paper.id)
    return (
      <Solved
        key={bank.paper.id}
        paper={bank.paper}
        progressKey={paperKey({ id: bank.paper.id, fromBank: true })}
        inviteCode={inviteCode}
        entries={entries}
        onOpenPack={onOpenPack}
        onBack={closePaper}
        bar={
          <BankPaperBar
            paper={bank.paper}
            saved={Boolean(mine)}
            signedIn={signedIn}
            onSave={() => {
              const { id, title, course, university, year, questions, practice } = bank.paper
              setPapers(saveSolved({ title, course, university, year, questions, bankId: id, fileName: '', ...(practice && { practice: true }) }))
            }}
          />
        }
      />
    )
  }

  const open = papers.find((p) => p.id === openId)
  if (open) {
    return (
      <Solved
        key={open.id}
        paper={open}
        progressKey={paperKey(open)}
        inviteCode={inviteCode}
        entries={entries}
        onOpenPack={onOpenPack}
        onBack={closePaper}
        onDelete={() => {
          setPapers(removeSolved(open.id))
          setOpenId(null)
        }}
        onShareToBank={
          !open.single && !open.bankId
            ? () => {
                setShareNonce(Date.now())
                requestAnimationFrame(() => document.getElementById('share-to-bank')?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
              }
            : null
        }
        footer={
          !open.single && (
          <ShareToBank
            key={open.id}
            paper={open}
            openNonce={shareNonce}
            signedIn={signedIn}
            authReady={authReady}
            online={online}
            onShared={(bankId) => setPapers(updateSolved(open.id, { bankId }))}
          />
          )
        }
      />
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <Eyebrow>Neo · past questions</Eyebrow>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-stone-900">Solve past questions</h1>
        <p className="mt-2 max-w-2xl text-stone-600">
          Snap or upload a past exam paper. Neo solves every question step by step, the way you’d write it in the exam, and tells you which of your packs to revise
          each topic from. Stuck on just one question? Snap it. Or find papers your coursemates already solved in the past-paper bank.
        </p>
      </div>

      <section className="card p-6 sm:p-8" aria-label="Add a question or paper">
        {!status && signedIn && (
          <div className="mx-auto mb-6 flex w-fit rounded-xl bg-stone-100 p-1" role="tablist" aria-label="What to solve">
            {[
              ['one', 'One question'],
              ['paper', 'Whole paper'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={mode === id}
                onClick={() => setMode(id)}
                className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${mode === id ? 'bg-white text-stone-900 shadow-card' : 'text-stone-500 hover:text-stone-800'}`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {status ? (
          <Working status={status} onCancel={() => abort.current?.abort()} />
        ) : !signedIn ? (
          <div className="space-y-3">
            <p className="font-semibold text-stone-900">Sign in to have Neo solve your questions</p>
            <div className="min-h-10">{authReady && <SignIn text="continue_with" />}</div>
          </div>
        ) : mode === 'one' ? (
          <SnapQuestion online={online} onSolve={solveOne} />
        ) : (
          <div className="flex flex-col items-center gap-4 text-center">
            <NeoAvatar className="size-14 text-2xl" />
            <div>
              <p className="text-lg font-bold text-stone-900">Add the exam paper</p>
              <p className="mt-1 text-sm text-stone-500">A PDF, or clear photos of each page (up to {MAX_PAPER_PAGES} pages).</p>
            </div>
            <input
              ref={input}
              type="file"
              accept="application/pdf,.pdf,image/jpeg,image/png,image/webp"
              multiple
              className="sr-only"
              id="paper-file"
              onChange={(e) => solve(e.target.files)}
              disabled={!online}
            />
            <div className="flex flex-wrap justify-center gap-3">
              <Button variant="primary" icon={Upload} onClick={() => input.current?.click()} disabled={!online}>
                Upload the paper
              </Button>
              <Button icon={Camera} onClick={() => input.current?.click()} disabled={!online}>
                Take photos
              </Button>
            </div>
            <p className="text-xs text-stone-500">Each paper uses part of your plan’s allowance, like a study pack. Check Neo’s working against your notes.</p>
          </div>
        )}
        {!status && signedIn && !online && <p className="mt-3 text-center text-sm text-amber-700">You’re offline. Connect to have Neo solve questions.</p>}
        {error && (
          <div className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200" role="alert">
            <p>
              {error.message}
              {error.resetsAt && ` It refills at ${formatResetTime(error.resetsAt)}.`}
            </p>
            {error.reason && canUpgrade && (
              <Button size="sm" variant="primary" icon={Sparkles} onClick={onOpenPlans} className="mt-2">
                See plans
              </Button>
            )}
          </div>
        )}
      </section>

      {papers.length > 0 && (
        <section aria-labelledby="solved-heading" className="space-y-3">
          <h2 id="solved-heading" className="text-lg font-bold text-stone-900">
            Your solved questions
          </h2>
          <ul className="space-y-2">
            {papers.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(p.id)}
                  className="card flex w-full items-center gap-4 p-4 text-left transition hover:shadow-card-hover"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                    <FileQuestion className="size-5" strokeWidth={2.25} aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-stone-900">{p.title}</span>
                    <span className="block truncate text-sm text-stone-500">
                      {[p.course, p.single ? 'One question' : `${p.questions.length} question${p.questions.length === 1 ? '' : 's'}`, savedDate.format(p.savedAt)].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <BankSearch online={online} signedIn={signedIn} onOpen={openBank} />
    </div>
  )
}

function Working({ status, onCancel }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const seconds = Math.max(0, Math.round((now - status.started) / 1000))
  return (
    <div className="flex flex-col items-center gap-4 py-4 text-center" role="status">
      <div className="relative">
        <NeoAvatar className="size-14 text-2xl" />
        <Loader2 className="absolute -right-2 -bottom-2 size-6 animate-spin rounded-full bg-white text-brand-600" aria-hidden />
      </div>
      <div>
        <p className="text-lg font-bold text-stone-900">
          {status.single
            ? status.stage === 'pages'
              ? 'Preparing the photo…'
              : 'Neo is solving your question…'
            : status.stage === 'pages'
              ? 'Preparing the pages…'
              : seconds < 25
                ? 'Neo is reading the paper…'
                : 'Neo is solving each question…'}
        </p>
        <p className="mt-1 text-sm text-stone-500">
          {status.single
            ? `Usually 15–40 seconds · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
            : status.stage === 'pages'
            ? status.total
              ? `Page ${Math.min(status.done + 1, status.total)} of ${status.total}`
              : 'Opening the file'
            : `${status.pages} page${status.pages === 1 ? '' : 's'} · usually 1–3 minutes · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`}
        </p>
        <p className="mt-1 text-xs text-stone-500">You can lock your phone; come back to this screen to see {status.single ? 'the answer' : 'the answers'}.</p>
      </div>
      <Button size="sm" variant="ghost" onClick={onCancel}>
        Cancel
      </Button>
    </div>
  )
}

// A solved paper: the student's own (onDelete, and `footer` to share it), or
// one from the bank (`bar`: Save, Share and Report). One big button takes the
// student to the next question they haven't checked yet, and once they're all
// checked, back through the ones marked "Missed it".
// Answers checked (and marked) are kept under `progressKey`, follow the
// account, and make this paper the home screen's "Pick up where you left off".
function Solved({ paper, progressKey, inviteCode, entries, onOpenPack, onBack, onDelete, bar, footer, onShareToBank }) {
  const [progress, setProgress] = useState(() => readPaper(progressKey))
  const [askDelete, setAskDelete] = useState(false)
  const { checked: shown, marks } = progress
  useEffect(() => {
    rememberPaper({ key: progressKey, title: paper.title, course: paper.course, total: paper.questions.length, practice: paper.practice })
  }, [progressKey, paper])
  useEffect(() => savePaper(progressKey, progress), [progressKey, progress])
  const total = paper.questions.length
  const done = shown.size
  const next = paper.questions.findIndex((_, i) => !shown.has(i))
  const missedList = paper.questions.map((_, i) => i).filter((i) => marks[i] === 'missed')
  const got = Object.values(marks).filter((m) => m === 'got').length
  const missed = missedList.length
  const code = courseCode(paper.course, paper.title) || (paper.practice ? 'Practice' : 'Paper')
  const [from, to] = coverColors(paper.course || paper.title || '')

  function go(i) {
    document.getElementById(`q-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  function startAgain() {
    setProgress({ checked: new Set(), marks: {} })
    go(0)
  }
  // Hides the answers to the ones missed, so they can be tried again.
  function redoMissed() {
    setProgress(({ checked, marks }) => ({
      checked: new Set([...checked].filter((i) => marks[i] !== 'missed')),
      marks: Object.fromEntries(Object.entries(marks).filter(([, m]) => m !== 'missed')),
    }))
    go(missedList[0])
  }
  function practise() {
    if (next !== -1) go(next)
    else if (missed) redoMissed()
    else startAgain()
  }
  function mark(i, value) {
    setProgress(({ checked, marks }) => {
      const nextMarks = { ...marks }
      if (nextMarks[i] === value) delete nextMarks[i]
      else nextMarks[i] = value
      return { checked, marks: nextMarks }
    })
  }
  const label =
    next !== -1 ? (done === 0 ? 'Start practising' : `Keep going · Q${paper.questions[next].number}`) : missed ? `Redo the ${missed === 1 ? 'one' : missed} you missed` : 'Practise again'
  const pct = (n) => `${total ? (n / total) * 100 : 0}%`
  const summary =
    done === 0
      ? 'Try each one first, then check the working.'
      : [`${done} of ${total} ${paper.practice ? 'answers' : 'solutions'} checked`, got && `${got} got it`, missed && `${missed} missed`].filter(Boolean).join(' · ')

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Button size="sm" variant="ghost" icon={ArrowLeft} onClick={onBack}>
          All papers
        </Button>
        {onDelete && (
          <Button
            size="sm"
            variant="ghost"
            icon={Trash2}
            onClick={() => setAskDelete(true)}
          >
            Delete
          </Button>
        )}
      </div>
      {askDelete && (
        <ConfirmSheet
          title="Delete these solutions?"
          body="They’re removed from this device. You can solve the paper again later."
          confirmLabel="Delete"
          icon={Trash2}
          danger
          onConfirm={onDelete}
          onClose={() => setAskDelete(false)}
        />
      )}

      <section className="card overflow-hidden" aria-labelledby="paper-title">
        <div className="relative flex h-32 items-end overflow-hidden p-5 text-white sm:h-40" style={{ backgroundImage: `linear-gradient(135deg, ${from}, ${to})` }}>
          <span className="absolute -top-10 -right-10 size-40 rounded-full bg-white/10" aria-hidden />
          <span className="absolute top-12 right-16 size-16 rounded-full bg-white/10" aria-hidden />
          {(paper.practice || bar) && (
            <span className="absolute top-4 left-5 inline-flex items-center gap-1 rounded-full bg-black/20 px-2.5 py-1 text-xs font-semibold backdrop-blur-sm">
              {paper.practice ? <NotebookPen className="size-3.5" aria-hidden /> : <Building2 className="size-3.5" aria-hidden />}
              {paper.practice ? 'Practice paper' : [paper.university, paper.year && `${paper.year} session`].filter(Boolean).join(' · ')}
            </span>
          )}
          <span className="relative text-4xl font-extrabold tracking-tight sm:text-5xl">{code}</span>
        </div>
        <div className="space-y-4 p-5">
          <div>
            <h1 id="paper-title" className="text-xl font-extrabold tracking-tight text-stone-900 sm:text-2xl">
              {paper.title}
            </h1>
            <p className="mt-1 text-sm text-stone-500">
              {paper.single ? 'Solved by Neo' : `${total} question${total === 1 ? '' : 's'}`}
              {paper.single ? '' : paper.practice ? ' · worked answers' : ' · solved by Neo'}
              {paper.practice ? ' · written by StudyPack from course material, not a real exam paper' : bar ? ' · shared by a student' : ''}
            </p>
          </div>
          <Button variant="primary" size="lg" className="w-full" icon={next === -1 ? RotateCcw : Play} onClick={practise}>
            {label}
          </Button>
          <div>
            <div className="flex h-1.5 overflow-hidden rounded-full bg-stone-100" aria-hidden>
              <div className="h-full bg-emerald-500 transition-all" style={{ width: pct(got) }} />
              <div className="h-full bg-rose-500 transition-all" style={{ width: pct(missed) }} />
              <div className="h-full bg-brand-500 transition-all" style={{ width: pct(done - got - missed) }} />
            </div>
            <p className="mt-1.5 text-xs text-stone-500">{summary}</p>
            {next === -1 && missed > 0 && (
              <button type="button" onClick={startAgain} className="mt-2 text-xs font-semibold text-brand-700 hover:underline">
                Or start again from Q{paper.questions[0].number}
              </button>
            )}
          </div>
          {next === -1 && got + missed === total && total > 0 && (
            <ScoreShare
              got={got}
              of={total}
              course={courseCode(paper.course, paper.title)}
              practice={paper.practice}
              progressKey={progressKey}
              bankId={paper.bankId}
              inviteCode={inviteCode}
            />
          )}
          {bar}
        </div>
      </section>
      {footer}
      <ol className="space-y-4">
        {paper.questions.map((q, i) => (
          <Question
            key={`${q.number}-${i}`}
            id={`q-${i}`}
            q={q}
            practice={paper.practice}
            revise={packToRevise(q, entries)}
            onOpenPack={onOpenPack}
            shown={shown.has(i)}
            onShow={() => setProgress((p) => ({ ...p, checked: new Set(p.checked).add(i) }))}
            mark={marks[i]}
            onMark={(value) => mark(i, value)}
          />
        ))}
      </ol>
      {next === -1 && onShareToBank && <ShareNudge course={courseCode(paper.course, paper.title)} onShare={onShareToBank} />}
    </div>
  )
}

function Question({ id, q, practice, revise, onOpenPack, shown, onShow, mark, onMark }) {
  return (
    <li id={id} className="card scroll-mt-20 overflow-hidden">
      <div className="space-y-2 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-brand-600 px-2 py-0.5 text-sm font-bold text-white">Q{q.number}</span>
          {q.marks && <Badge>{q.marks}</Badge>}
          {q.topic && <Badge tone="brand">{q.topic}</Badge>}
          {mark && (
            <span
              className={`ml-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${mark === 'got' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}
            >
              {mark === 'got' ? <Check className="size-3.5" aria-hidden /> : <X className="size-3.5" aria-hidden />}
              {mark === 'got' ? 'Got it' : 'Missed'}
            </span>
          )}
        </div>
        <div className="text-[15px] leading-relaxed whitespace-pre-line text-stone-900">
          <Rich text={q.question} />
        </div>
      </div>
      {shown ? (
        <div className="space-y-4 border-t border-stone-100 bg-stone-50/60 p-5">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-stone-500">
            {practice ? 'Worked answer' : <><NeoAvatar className="size-5 text-[10px]" />Neo’s working</>}
          </p>
          <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-stone-800">
            {q.steps.map((step, i) => (
              <li key={i}>
                <Rich text={step} />
              </li>
            ))}
          </ol>
          <div className="flex items-start gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
            <div>
              <span className="font-semibold">Answer: </span>
              <Rich text={q.answer} />
            </div>
          </div>
          {q.tip && (
            <p className="flex items-start gap-2 text-sm text-stone-600">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-amber-500" aria-hidden />
              <span>
                <Rich text={q.tip} />
              </span>
            </p>
          )}
          {revise && (
            <button
              type="button"
              onClick={() => onOpenPack(revise)}
              className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1.5 text-sm font-semibold text-brand-700 ring-1 ring-brand-200 transition hover:bg-brand-100"
            >
              <BookMarked className="size-4 shrink-0" aria-hidden />
              <span className="truncate">Revise this: {revise.topic || revise.title}</span>
            </button>
          )}
          <div className="space-y-2.5 border-t border-stone-200/70 pt-4">
            <p className="text-sm font-semibold text-stone-700">How did you do?</p>
            <div className="grid grid-cols-2 gap-2">
              <MarkButton active={mark === 'got'} icon={Check} tone="bg-emerald-500 ring-emerald-500" win onClick={() => onMark('got')}>
                Got it
              </MarkButton>
              <MarkButton active={mark === 'missed'} icon={X} tone="bg-rose-500 ring-rose-500" onClick={() => onMark('missed')}>
                Missed it
              </MarkButton>
            </div>
          </div>
        </div>
      ) : (
        <div className="border-t border-stone-100 p-3">
          <button type="button" onClick={onShow} className="w-full rounded-xl py-2 text-sm font-semibold text-brand-700 transition hover:bg-brand-50">
            {practice ? 'Show the worked answer' : 'Show Neo’s solution'}
          </button>
        </div>
      )}
    </li>
  )
}

// Tapping the chosen one again clears it.
// Got it / Missed it. Marking it "Got it" pops with a splash and a double
// buzz; "Missed it" just a firmer buzz and a bounce (src/lib/feel.js).
function MarkButton({ active, icon: Icon, tone, win, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={(e) => {
        if (!active) {
          pop(e.currentTarget, { burst: win })
          buzz(win ? 'success' : 'miss')
        }
        onClick()
      }}
      className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold ring-1 transition ${active ? `${tone} text-white` : 'bg-white text-stone-700 ring-stone-200 hover:bg-stone-100'}`}
    >
      <Icon className="size-4" aria-hidden />
      {children}
    </button>
  )
}

// At the end of a student's own paper (not yet in the bank), once every
// answer has been checked: ask them to share it, while they can see it was
// worth having. Opens the Share to the bank form near the top.
function ShareNudge({ course, onShare }) {
  return (
    <div className="rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-100">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white">
          <Users className="size-5" aria-hidden />
        </span>
        <p className="min-w-0 flex-1 text-sm text-stone-700">
          <span className="font-semibold text-stone-900">Done with this paper?</span> Share it to the bank so{' '}
          {course ? `everyone taking ${course}` : 'your coursemates'} can practise it too.
        </p>
      </div>
      <Button variant="primary" className="mt-3 w-full" icon={Users} onClick={onShare}>
        Share to the bank
      </Button>
    </div>
  )
}

// Once every answer is marked: the score, and buttons to share it. A bank
// paper's link opens that paper for whoever taps it.
function ScoreShare({ got, of, course, practice, progressKey, bankId, inviteCode }) {
  // A bank paper, or the student's own paper once shared to the bank.
  const paperId = progressKey.startsWith('bank:') ? progressKey.slice(5) : (bankId ?? null)
  const { text, url } = paperScoreShare({ got, of, course, practice, paperId, ref: inviteCode ?? 'share-score' })
  const good = got / of >= 0.5
  return (
    <div className="rounded-2xl bg-brand-50 p-4 ring-1 ring-brand-100">
      <div className="flex items-center gap-3">
        <span className="pop-in text-3xl font-extrabold tracking-tight text-brand-700">
          {got}/{of}
        </span>
        <span className="text-sm leading-snug text-stone-700">
          {got === of ? 'Every one right. Show it off.' : good ? 'Nice work. Share your score.' : 'Keep at it. Share this paper with your course mates.'}
        </span>
      </div>
      <ShareMenu size="sm" className="mt-3" text={text} url={url} />
    </div>
  )
}
