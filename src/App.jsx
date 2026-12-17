import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Analytics } from '@vercel/analytics/react'
import { analyticsPath, cleanAnalyticsEvent } from './lib/analytics.js'
import AiGenerate from './components/AiGenerate.jsx'
import { SkeletonPage } from './components/ui.jsx'
import AppHeader from './components/AppHeader.jsx'
import ExtractedPreview from './components/ExtractedPreview.jsx'
import FeelSettings from './components/FeelSettings.jsx'
import ReportProblem from './components/ReportProblem.jsx'
import GuideHero from './components/GuideHero.jsx'
import Landing from './components/Landing.jsx'
import Library from './components/Library.jsx'
import LoadBoundary from './components/LoadBoundary.jsx'
import { PastePanel, ScanPanel, YoutubePanel } from './components/ScanPanel.jsx'
import { youtubeNotes } from './lib/youtube.js'
import Toast from './components/Toast.jsx'
import Today, { TodayStrip } from './components/Today.jsx'
import BottomNav from './components/BottomNav.jsx'
import WhatsNew from './components/WhatsNew.jsx'
import GettingStarted from './components/GettingStarted.jsx'
import HomeFeed, { HomeExams, HomeGreeting, HomePickUp } from './components/HomeFeed.jsx'
import { checklist, readStart, saveStart } from './lib/gettingStarted.js'
import Reminders from './components/Reminders.jsx'
import WeeklyEmail from './components/WeeklyEmail.jsx'
import { useDueCards } from './lib/dueCards.js'
import ExamPlan from './components/ExamPlan.jsx'
import WeakTopics from './components/WeakTopics.jsx'
import { dailyPlan, TASK_XP, upcomingExams, useExamPlan } from './lib/examPlan.js'
import { SourceContext } from './lib/sourceContext.js'
import { friendlyError } from './lib/staleBuild.js'
import { AI_GENERATION_ENABLED, SIGN_IN_ENABLED } from './config.js'
import { useAuth } from './lib/auth.js'
import { takePaymentReturn, useBilling } from './lib/billing.js'
import { captureReferral, countVisit } from './lib/referral.js'
import { packLabel, shareUrl, streakMessage, streakUrl, takePackParam, useInviteCode } from './lib/shareLinks.js'
import { fetchShared, listShared, removeShared, sharePack } from './lib/shared.js'
import { takeMockParam } from './lib/mockLinks.js'
import { takePaperParam } from './lib/paperBank.js'
import { pendingClass, takeClassParam } from './lib/classes.js'
import ClassCard from './components/ClassCard.jsx'
import { buildFlashcards } from './lib/flashcards.js'
import { generateStudyGuide, getPendingJobs, resumePendingJob } from './lib/generateStudyGuide.js'
import { parseDocument, ScannedPdfError, validateFile } from './lib/parseDocument.js'
import { isImageFile, MAX_SCAN_PAGES, pastedResult, photos, readScan, scannedPdf } from './lib/scanPages.js'
import { buildQuiz } from './lib/quiz.js'
import { clearPendingUpload, markPendingUpload, takeInterruptedUploadMessage } from './lib/pendingUpload.js'
import { takeSharedFile } from './lib/sharedFile.js'
import { validateStudyGuide } from './lib/studyGuideFormat.js'
import { useLibrary } from './lib/useLibrary.js'
import { useCardMemory } from './lib/cardMemory.js'
import { practiceQuestions, topicInsights } from './lib/insights.js'
import { readAll as readQuizResults, useQuizResults } from './lib/quizResults.js'
import { fingerprint } from './lib/library.js'
import { useStreak } from './lib/streak.js'
import { useFocus } from './lib/focus.js'
import { courseWash } from './lib/homeFeed.js'
import { useProgressSync } from './lib/progressSync.js'
import { useStudySound } from './lib/studySound.js'
import { loadSource, restoreSource, saveSource, sourceFromResult, takeSource } from './lib/sourceStore.js'
import { splitIntoParts } from './lib/splitNotes.js'
import { prepareDiagramPages, useDiagramPages } from './lib/useDiagramPages.js'
import { useOnline } from './lib/useOnline.js'
import { rememberPack } from './lib/resume.js'
import { MessageCircleQuestion, WifiOff } from 'lucide-react'

// The source viewer (pdf.js, KaTeX, JSZip) loads the first time it's opened.
const SourceSheet = lazy(() => import('./components/source/SourceSheet.jsx'))
// "Ask about this pack" loads the first time it's opened.
const AskPanel = lazy(() => import('./components/AskPanel.jsx'))
// "Solve past questions" loads the first time it's opened.
const PastQuestions = lazy(() => import('./components/PastQuestions.jsx'))
const ClassBoard = lazy(() => import('./components/ClassBoard.jsx'))
const MindMap = lazy(() => import('./components/MindMap.jsx'))
// Screens reached with a tap load then, so the first screen (Landing, Home,
// Today, Library, upload) isn't held up by code it doesn't show. The service
// worker still caches them all in the background, so they open offline too.
const Plans = lazy(() => import('./components/Plans.jsx'))
const PackLibrary = lazy(() => import('./components/PackLibrary.jsx'))
const ExamPrep = lazy(() => import('./components/ExamPrep.jsx'))
const ReferralStats = lazy(() => import('./components/ReferralStats.jsx'))
// A pack's tabs: when one opens, the rest start loading (preloadPackViews).
const packViews = {
  StudyGuide: () => import('./components/StudyGuide.jsx'),
  Flashcards: () => import('./components/Flashcards.jsx'),
  Quiz: () => import('./components/Quiz.jsx'),
  Theory: () => import('./components/Theory.jsx'),
  Progress: () => import('./components/Progress.jsx'),
}
const StudyGuide = lazy(packViews.StudyGuide)
const Flashcards = lazy(packViews.Flashcards)
const Quiz = lazy(packViews.Quiz)
const Theory = lazy(packViews.Theory)
const Progress = lazy(packViews.Progress)
const preloadPackViews = () => Object.values(packViews).forEach((load) => load().catch(() => {}))

// How many parts of a long lecture are written at the same time when they're
// all made at once. Each part is several Claude calls, so more would risk
// Bedrock's rate limits.
const PARALLEL_PARTS = 2

// Read once per page load (outside the component, so StrictMode's double
// render can't consume it before it's shown).
const interruptedUploadMessage = takeInterruptedUploadMessage()
// Study packs that were still being written when the page last closed or
// reloaded (e.g. the phone unloaded it), possibly several parts of a long
// lecture. They're finished on the home page.
const pendingJobsAtLoad = AI_GENERATION_ENABLED ? getPendingJobs() : []
// A Paystack payment reference, if we've just come back from checkout.
const paymentReturn = takePaymentReturn()
// A share link (?ref=…) this visit came through.
captureReferral()
countVisit()
// A shared link to a Pack library pack (/?pack=<id>, src/lib/shareLinks.js).
const linkedPack = takePackParam()
// A shared past paper (?paper=<id>) opens on the Past questions screen.
const linkedPaper = takePaperParam()
// A shared Exam prep link (?mock=jamb) opens that exam.
const linkedMock = takeMockParam()
// A class invite (?class=<id>) opens that class's leaderboard, also after a
// reload part-way through signing in (pendingClass).
const linkedClass = takeClassParam() ?? (linkedPack || linkedPaper || linkedMock || paymentReturn ? null : pendingClass())

// Each screen has its own address (#/library, #/plans, …) and history entry,
// so the browser's Back and Forward buttons (and Android's back gesture) move
// between screens. Study screens need a pack in memory, so after a reload
// they fall back to the home page.
const VIEWS = ['home', 'today', 'library', 'explore', 'exams', 'plans', 'stats', 'solve', 'class', 'notes', 'guide', 'flashcards', 'quiz', 'theory', 'progress', 'map']
const NEEDS_PACK = ['notes', 'guide', 'flashcards', 'quiz', 'theory', 'progress', 'map']
const viewFromUrl = () => {
  const view = window.location.hash.replace(/^#\/?/, '')
  return VIEWS.includes(view) ? view : 'home'
}
// Scrolls to an element once a newly opened screen has drawn it (up to 3 s).
function scrollWhenShown(selector, tries = 30) {
  const el = document.querySelector(selector)
  if (el) return el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  if (tries > 0) setTimeout(() => scrollWhenShown(selector, tries - 1), 100)
}

const urlFor = (view) => (view === 'home' ? window.location.pathname + window.location.search : `#/${view}`)
const initialView = paymentReturn ? 'plans' : linkedPack ? 'explore' : linkedPaper ? 'solve' : linkedMock ? 'exams' : linkedClass ? 'class' : NEEDS_PACK.includes(viewFromUrl()) ? 'home' : viewFromUrl()
window.history.replaceState({ view: initialView }, '', urlFor(initialView))

export default function App() {
  // view: 'home' | 'today' | 'library' | 'explore' | 'plans' | 'stats' | 'notes' | 'guide' | 'flashcards' | 'quiz' | 'theory'
  const [view, setView] = useState(initialView)
  const [status, setStatus] = useState(interruptedUploadMessage ? 'error' : 'idle') // for the home screen: 'idle' | 'parsing' | 'error'
  const [fileName, setFileName] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState(interruptedUploadMessage ?? '')

  const [guide, setGuide] = useState(null)
  const [paperLink, setPaperLink] = useState(linkedPaper) // opened once, then forgotten
  const [classLink, setClassLink] = useState(linkedClass) // likewise
  const forgetClassLink = useCallback(() => setClassLink(null), [])
  const [activeEntryId, setActiveEntryId] = useState(null) // library entry currently open
  const auth = useAuth()
  const library = useLibrary(auth.user, { onSessionExpired: auth.expire })
  // The home screen's "Pick up where you left off": the pack and screen last open.
  const activeEntry = activeEntryId ? library.entries.find((e) => e.id === activeEntryId) : null
  useEffect(() => rememberPack(activeEntry, view), [activeEntry, view])
  // XP, streak, exams, flashcard memory and quiz answers follow the account
  // across devices (src/lib/progressSync.js).
  useProgressSync(auth.user)
  const billing = useBilling(auth.user)
  const paymentChecked = useRef(false)
  // The Pack library: { packs, allowance, canModerate } once loaded.
  const [shared, setShared] = useState(null)
  const [sharedBusy, setSharedBusy] = useState(null) // pack id being added/removed
  const [sharedError, setSharedError] = useState(null)
  const ownPrints = useMemo(() => new Set(library.entries.map((e) => e.fingerprint)), [library.entries])
  const sharedPrints = useMemo(() => new Set((shared?.packs ?? []).map((p) => p.fingerprint)), [shared])
  // A pack someone shared a link to, opened once the library (and, signed
  // out, a sign-in) allows.
  const [pendingPack, setPendingPack] = useState(linkedPack)
  // Shares carry the student's invite code, so they can earn free days.
  const inviteCode = useInviteCode(auth.user?.id)
  // The open pack in the Pack library, if it's there: a score share links to it.
  const guidePrint = useMemo(() => (guide ? fingerprint(guide) : null), [guide])
  const sharedGuideId = shared?.packs?.find((p) => p.fingerprint === guidePrint)?.id ?? null
  const [toast, setToast] = useState(null)
  const dismissToast = useCallback(() => setToast(null), [])
  const notify = (message, extra = {}) => setToast({ id: Date.now(), message, ...extra })

  // The "Get started" list ticks off past questions once they've been opened.
  useEffect(() => {
    const started = view === 'solve' && readStart()
    if (started && !started.solve) saveStart({ ...started, solve: true })
  }, [view])

  useEffect(() => {
    if (auth.error) setToast({ id: Date.now(), message: auth.error, tone: 'error' })
  }, [auth.error])

  // A "sign in to generate" error is stale once they have.
  useEffect(() => {
    if (auth.user) setGenerateError(null)
  }, [auth.user])

  // Back from Paystack: apply the payment once we know who's signed in.
  useEffect(() => {
    if (!paymentReturn || !auth.ready || paymentChecked.current) return
    paymentChecked.current = true
    if (!auth.user) return notify('Sign in with the same Google account to finish your upgrade.', { tone: 'error' })
    billing
      .verify(paymentReturn)
      .then((state) => {
        const name = state.plans.find((p) => p.id === state.plan)?.name
        notify(state.plan === 'free' ? 'Payment received.' : `You’re on ${name}. Thank you!`)
      })
      .catch((err) => notify(err.message, { tone: 'error' }))
    // billing.verify is stable; runs once auth is known.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.ready, auth.user])

  function signOut() {
    auth.signOut()
    library.forgetAccount()
    notify('Signed out. Your synced packs are safe in your account.')
  }
  const [isGenerating, setIsGenerating] = useState(false)
  // null, or { message, reason?, resetsAt? } (reason/resetsAt for plan limits)
  const [generateError, setGenerateError] = useState(null)
  const generateAbort = useRef(null)
  // Diagram pages in the notes (found on the device), and how many the plan
  // lets Claude see as pictures; the student can switch them off.
  const diagramPages = useDiagramPages(result)
  const currentPlan = billing.billing?.plans?.find((p) => p.id === billing.billing?.plan)
  const diagramLimit = auth.user ? (currentPlan?.diagramPages ?? 0) : 0
  const [sendDiagrams, setSendDiagrams] = useState(true)
  // Notes too long for one pack on this plan are split into parts, each its
  // own pack (src/lib/splitNotes.js). doneParts: part numbers already made
  // from these notes, so the student can see what's left.
  const maxChars = auth.user ? currentPlan?.maxChars : null
  const parts = useMemo(
    () => (result && maxChars && result.fullText.length > maxChars ? splitIntoParts(result.fullText, maxChars) : null),
    [result, maxChars],
  )
  const [doneParts, setDoneParts] = useState({ result: null, numbers: new Set() })
  const [generatingPart, setGeneratingPart] = useState(null)
  const partSuffix = (part) => ` (Part ${part.number} of ${parts.length})`
  const markPartDone = (forResult, number) =>
    setDoneParts((done) => ({ result: forResult, numbers: new Set(done.result === forResult ? done.numbers : []).add(number) }))
  // Making every part at once (generateAllParts): null, or { result, running,
  // statuses: { [part number]: { state, message?, resetsAt? } } } with state
  // 'queued' | 'writing' | 'done' | 'failed' | 'waiting' (for the allowance).
  const [batch, setBatch] = useState(null)
  const batchAbort = useRef(null)
  // { fileName, count } while packs from before a reload are being finished.
  const [resumingJob, setResumingJob] = useState(
    pendingJobsAtLoad.length ? { fileName: pendingJobsAtLoad[0].fileName, count: pendingJobsAtLoad.length } : null,
  )
  const resumeAbort = useRef(null)

  // Built once per guide, so quiz option order stays put while switching views.
  const cards = useMemo(() => (guide ? buildFlashcards(guide) : []), [guide])
  // Flashcard memory is kept per pack (by its content), plus a daily streak.
  const packKey = useMemo(() => (guide ? fingerprint(guide) : null), [guide])
  const cardMemory = useCardMemory(packKey)
  const streak = useStreak()
  // Focus sessions, the daily goal and XP (the Today screen). The timer keeps
  // running across screens; a credited session also counts for the streak.
  const focus = useFocus({
    onEnded: ({ minutes, xp, finished }) => {
      if (!minutes) return
      streak.studied()
      notify(`${finished ? 'Session done' : 'Session saved'}: ${minutes} minute${minutes === 1 ? '' : 's'}, +${xp} XP`)
    },
  })
  // Flashcards due across the library (the Today screen and the tab bar's
  // badge), re-read on each screen change so cards just marked count.
  const due = useDueCards(library.entries, view)
  // Exam dates and today's plan (src/lib/examPlan.js), on the Today screen.
  // Rain, waves or brown noise while a focus session runs (src/lib/studySound.js).
  const studySound = useStudySound(Boolean(focus.timerState && !focus.timerState.paused))
  const examPlan = useExamPlan(focus.now)
  const exams = useMemo(() => upcomingExams(examPlan.exams, examPlan.today), [examPlan.exams, examPlan.today])
  // An exam today or tomorrow: home leads with it (src/components/HomeFeed.jsx ExamEve).
  const examEve = exams[0]?.daysLeft <= 1
  const planTasks = useMemo(
    () => dailyPlan({ exams: examPlan.exams, entries: library.entries, due, today: examPlan.today }),
    [examPlan.exams, library.entries, due, examPlan.today],
  )
  const courses = useMemo(() => [...new Set(library.entries.map((e) => e.course).filter((c) => c && c !== 'Uncategorized'))], [library.entries])
  // A request to start a round of due cards, from Today's "Review".
  const [reviewDue, setReviewDue] = useState(null)
  const online = useOnline()
  const [askOpen, setAskOpen] = useState(false)
  // "Ask your library" (the Library screen): a chat across every pack.
  const [libraryAskOpen, setLibraryAskOpen] = useState(false)
  const questions = useMemo(() => (guide ? buildQuiz(guide) : []), [guide])
  // Answers kept across visits, for weak topics on Progress.
  const quizResults = useQuizResults(packKey)
  const insight = useMemo(
    () =>
      guide && topicInsights({ modules: guide.modules, questions, cards, results: quizResults.results, cardRecords: cardMemory.records }),
    [guide, questions, cards, quizResults.results, cardMemory.records],
  )
  // Requests from Progress: a quiz round on one topic, flashcards on one
  // topic, or a question for the chat. Each carries a nonce so repeats count.
  const [practice, setPractice] = useState(null)
  const [cardFocus, setCardFocus] = useState(null)
  const [askPrefill, setAskPrefill] = useState(null)

  // The lecture behind the open pack, for the source viewer: linked when the
  // pack is made from notes, or read back from this device (src/lib/sourceStore.js).
  const [packSource, setPackSource] = useState(null) // { key, fileName, type, sections, file?, photos? }
  const guideSource = packSource && packSource.key === packKey ? packSource : null
  const notesSource = useMemo(() => sourceFromResult(result), [result])
  useEffect(() => {
    if (!packKey || packSource?.key === packKey) return
    let alive = true
    loadSource(packKey).then((record) => alive && record && setPackSource({ ...record, key: packKey }))
    return () => {
      alive = false
    }
    // Only a new pack needs a lookup; packSource is read to skip one already linked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packKey])

  // The source viewer: null, or { source, target: { refs, nonce } }.
  const [viewer, setViewer] = useState(null)
  const openViewer = useCallback((source, refs = []) => {
    if (source) setViewer({ source, target: { refs, nonce: Date.now() } })
  }, [])
  const sourceContext = useMemo(
    () => ({ source: guideSource, open: (refs) => openViewer(guideSource, refs) }),
    [guideSource, openViewer],
  )
  const theoryItems = useMemo(
    () =>
      (guide?.modules ?? []).flatMap((module, m) =>
        (module.theory ?? []).map((t, i) => ({ ...t, id: `m${m}-t${i}`, moduleIndex: m, moduleTitle: module.title })),
      ),
    [guide],
  )

  // Flashcards reviewed this session; cleared when a new guide is loaded.
  const [reviewedCards, setReviewedCards] = useState(() => new Set())
  const markReviewed = (id) => setReviewedCards((prev) => (prev.has(id) ? prev : new Set(prev).add(id)))

  // Quiz answers this session: question id -> { selected, correct }.
  const [quizAnswers, setQuizAnswers] = useState(() => new Map())
  const recordAnswer = (id, answer) => {
    setQuizAnswers((prev) => new Map(prev).set(id, answer))
    quizResults.record([{ id, correct: answer.correct }])
    streak.studied()
  }
  const clearAnswers = (ids) =>
    setQuizAnswers((prev) => {
      const next = new Map(prev)
      ids.forEach((id) => next.delete(id))
      return next
    })

  function navigate(next) {
    // `depth` counts the screens opened in StudyPack this visit, so the header's
    // back arrow knows whether there's a StudyPack screen to go back to.
    if (next !== view) window.history.pushState({ view: next, depth: (window.history.state?.depth ?? 0) + 1 }, '', urlFor(next))
    setView(next)
    window.scrollTo({ top: 0 })
  }

  // Back and Forward. Read through refs, since the listener outlives renders.
  const viewRef = useRef(view)
  viewRef.current = view
  const hasPack = useRef({})
  hasPack.current = { notes: Boolean(result), guide: Boolean(guide), flashcards: Boolean(guide), quiz: Boolean(guide), theory: Boolean(guide), progress: Boolean(guide), map: Boolean(guide) }
  useEffect(() => {
    function onPopState(e) {
      let next = VIEWS.includes(e.state?.view) ? e.state.view : viewFromUrl()
      if (NEEDS_PACK.includes(next) && !hasPack.current[next]) {
        next = 'home'
        window.history.replaceState({ view: next }, '', urlFor(next))
      }
      // Closing the source viewer steps back within the same screen.
      if (next === viewRef.current) return
      setView(next)
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  // Shows a guide in the study views, starting a fresh session.
  function openGuide(newGuide, entryId, startView = 'guide') {
    setGuide(newGuide)
    setActiveEntryId(entryId)
    setReviewedCards(new Set())
    setQuizAnswers(new Map())
    navigate(startView)
  }

  // Every guide that's pasted, uploaded or generated arrives here already
  // validated, and is saved to the library before it's shown. `notes` is the
  // lecture it was made from, kept on this device for the source viewer.
  // Saves a pack to the library, with the lecture it was made from (kept on
  // this device for the source viewer). Returns library.add's result.
  function saveToLibrary(newGuide, sourceName, notes = null) {
    const saved = library.add(newGuide, sourceName)
    const source = sourceFromResult(notes)
    if (source) saveSource(fingerprint(newGuide), source)
    return saved
  }

  function loadGuide(newGuide, sourceName = fileName, notes = null) {
    const saved = saveToLibrary(newGuide, sourceName, notes)
    const source = sourceFromResult(notes)
    if (source) setPackSource({ ...source, key: fingerprint(newGuide) })
    if (saved.error) notify(`Opened, but not saved: ${saved.error}`, { tone: 'error' })
    else if (saved.duplicate) notify('Already in your library, so it wasn’t saved again')
    else notify('Saved to your library')
    openGuide(newGuide, saved.entry?.id ?? null)
  }

  const loadShared = useCallback(() => {
    listShared()
      .then(setShared)
      .catch(() => {}) // the page shows what it has; a retry happens on the next visit
  }, [])

  // Fresh when the Pack library or the Library (for "In the Pack library") is
  // shown, and when the account changes (allowance, "Shared by you"). The
  // quiz needs it to link a shared score to its pack.
  useEffect(() => {
    if (view === 'explore' || view === 'library' || (view === 'quiz' && !shared)) loadShared()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, auth.user?.id, loadShared])

  async function addFromShared(pack) {
    const owned = library.entries.find((e) => e.fingerprint === pack.fingerprint)
    if (owned) return openFromLibrary(owned)
    setSharedBusy(pack.id)
    setSharedError(null)
    try {
      const { entry, allowance } = await fetchShared(pack.id)
      setShared((s) => s && { ...s, allowance })
      setResult(null)
      setFileName('Pack library')
      loadGuide(entry.guide, 'Pack library')
    } catch (err) {
      if (err.status === 401) auth.expire()
      setSharedError({ message: err.message, reason: err.reason, resetsAt: err.resetsAt })
    } finally {
      setSharedBusy(null)
    }
  }

  // Opens a pack from a shared link: at once if signed in (or already in the
  // library); signed out, the Pack library shows it and waits for sign-in.
  useEffect(() => {
    if (!pendingPack || !shared || !auth.ready) return
    const pack = shared.packs.find((p) => p.id === pendingPack)
    if (!pack) {
      setPendingPack(null)
      notify('That pack isn’t in the Pack library any more. Here are the others.')
      return
    }
    if (!auth.user && !ownPrints.has(pack.fingerprint)) return
    setPendingPack(null)
    addFromShared(pack)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPack, shared, auth.ready, auth.user])

  async function shareToLibrary(entry) {
    try {
      const { alreadyShared } = await sharePack(entry)
      notify(alreadyShared ? 'That pack is already in the Pack library' : 'Shared to the Pack library. Thank you!')
      loadShared()
    } catch (err) {
      notify(err.message, { tone: 'error' })
    }
  }

  async function removeFromShared(pack) {
    setSharedBusy(pack.id)
    try {
      await removeShared(pack.id)
      notify(`Removed “${pack.topic}” from the Pack library`)
      loadShared()
    } catch (err) {
      notify(err.message, { tone: 'error' })
    } finally {
      setSharedBusy(null)
    }
  }

  function openFromLibrary(entry, startView = 'guide') {
    setResult(null) // lecture notes from an earlier upload don't belong to this pack
    setFileName(entry.sourceName || entry.course)
    openGuide(entry.guide, entry.id, startView)
  }

  // "Review" in the Today screen's Due today list: the pack's due cards only.
  function reviewDueCards(entry) {
    openFromLibrary(entry, 'flashcards')
    setReviewDue({ nonce: Date.now() })
  }

  // A task in today's plan: open the right pack on the right screen.
  function startPlanTask(task) {
    if (task.kind === 'review') return reviewDueCards(task.entry)
    if (task.kind === 'make') return reset()
    // A timed mock exam starts from the Quiz screen's "Exam mode".
    openFromLibrary(task.entry, task.kind === 'guide' ? 'guide' : 'quiz')
  }

  function togglePlanTask(task) {
    const xp = examPlan.toggle(task)
    focus.addXp(xp)
    if (xp > 0) {
      streak.studied()
      notify(`Done: +${TASK_XP} XP`)
    }
  }

  function deleteFromLibrary(entry) {
    const removed = library.remove(entry.id)
    if (!removed) return
    if (removed.error) return notify(removed.error, { tone: 'error' })
    if (entry.id === activeEntryId) setActiveEntryId(null)
    // Its lecture file goes too, but is held until Undo is no longer offered.
    const lecture = takeSource(fingerprint(entry.guide))
    notify(`Deleted “${entry.topic}”`, {
      action: {
        label: 'Undo',
        onClick: () => {
          const error = library.restore(removed.entry, removed.index)
          if (error) notify(error, { tone: 'error' })
          else lecture.then(restoreSource)
        },
      },
    })
  }

  // Makes every part not made yet, PARALLEL_PARTS at a time, saving each to
  // the library as it's ready (without opening it). If the plan's allowance
  // runs out, the parts left wait for it to refill instead of failing.
  async function generateAllParts() {
    const forResult = result
    const made = doneParts.result === forResult ? doneParts.numbers : new Set()
    const todo = parts.filter((p) => !made.has(p.number))
    if (!todo.length) return
    const controller = new AbortController()
    batchAbort.current = controller
    const update = (number, status) =>
      setBatch((b) => (b?.result === forResult ? { ...b, statuses: { ...b.statuses, [number]: status } } : b))
    setGenerateError(null)
    setBatch({ result: forResult, running: true, statuses: Object.fromEntries(todo.map((p) => [p.number, { state: 'queued' }])) })

    const queue = [...todo]
    let allowanceOut = null // { message, resetsAt } once the plan's allowance runs out
    let saved = 0
    // One part's pictures are rendered at a time: each render opens the whole
    // file, and phones run out of memory quickly.
    let rendering = Promise.resolve()
    const worker = async () => {
      for (let part = queue.shift(); part; part = queue.shift()) {
        if (controller.signal.aborted) return
        if (allowanceOut) {
          update(part.number, { state: 'waiting', ...allowanceOut })
          continue
        }
        update(part.number, { state: 'writing' })
        try {
          const inPart = part.from ? diagramPages?.filter((p) => p.ref >= part.from && p.ref <= part.to) : diagramPages
          const images = sendDiagrams
            ? await (rendering = rendering
                .catch(() => {})
                .then(() => prepareDiagramPages(forResult, inPart, diagramLimit, { signal: controller.signal })))
            : []
          const { guide: generated } = await generateStudyGuide({
            text: part.text,
            fileName: forResult.fileName,
            images,
            titleSuffix: partSuffix(part),
            signal: controller.signal,
          })
          saveToLibrary(generated, forResult.fileName, forResult)
          saved++
          markPartDone(forResult, part.number)
          update(part.number, { state: 'done' })
        } catch (err) {
          if (err.name === 'AbortError') return update(part.number, { state: 'queued' })
          if (err.status === 401) auth.expire()
          if (err.reason && err.reason !== 'too-long') {
            allowanceOut = { message: err.message, resetsAt: err.resetsAt }
            update(part.number, { state: 'waiting', ...allowanceOut })
          } else update(part.number, { state: 'failed', message: err.message })
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(PARALLEL_PARTS, todo.length) }, worker))
    batchAbort.current = null
    billing.refresh()
    if (controller.signal.aborted) return setBatch(null)
    setBatch((b) => (b?.result === forResult ? { ...b, running: false } : b))
    if (saved) notify(`${saved} of ${todo.length} parts made and saved to your library`)
    else notify('No parts were made', { tone: 'error' })
  }

  // `part` (from `parts`) makes a pack from that part of the notes only.
  async function handleGenerate(part = null) {
    setGenerateError(null)
    setIsGenerating(true)
    setGeneratingPart(part?.number ?? null)
    generateAbort.current = new AbortController()
    try {
      const signal = generateAbort.current.signal
      // A part's own diagram pages only; their numbers stay the whole file's.
      const inPart = part?.from ? diagramPages?.filter((p) => p.ref >= part.from && p.ref <= part.to) : diagramPages
      const images = sendDiagrams ? await prepareDiagramPages(result, inPart, diagramLimit, { signal }) : []
      const { guide: generated } = await generateStudyGuide({
        text: part?.text ?? result.fullText,
        fileName: result.fileName,
        images,
        titleSuffix: part ? partSuffix(part) : '',
        signal,
      })
      if (part) markPartDone(result, part.number)
      loadGuide(generated, result.fileName, result)
    } catch (err) {
      if (err.status === 401) auth.expire()
      if (err.name !== 'AbortError') setGenerateError({ message: err.message, reason: err.reason, resetsAt: err.resetsAt })
    } finally {
      setIsGenerating(false)
      billing.refresh()
    }
  }

  function fail(message) {
    setError(message)
    setStatus('error')
  }

  // The bundled sample, so first-time visitors can try every study view
  // without making a study guide first. Loaded on demand to keep the home page light.
  async function loadSample() {
    const { default: sample } = await import('./samples/strength-of-materials.json')
    const parsed = validateStudyGuide(sample)
    if (!parsed.ok) return fail('The sample study pack couldn’t be loaded.')
    setFileName('Sample study pack')
    setResult(null)
    setError('')
    setStatus('idle')
    loadGuide(parsed.guide, 'Sample study pack')
  }

  // Pick up study packs that were being written before the page reloaded.
  // One opens when it's ready; several (a long lecture's parts) are saved to
  // the library.
  useEffect(() => {
    if (!pendingJobsAtLoad.length || resumeAbort.current) return // the ref guards StrictMode's second run
    resumeAbort.current = new AbortController()
    const single = pendingJobsAtLoad.length === 1
    let saved = 0
    let failure = null
    Promise.all(
      pendingJobsAtLoad.map((job) =>
        resumePendingJob(job, { signal: resumeAbort.current.signal })
          .then((resumed) => {
            if (single) {
              loadGuide(resumed, job.fileName)
              notify('Your study pack is ready and saved')
            } else if (!saveToLibrary(resumed, job.fileName).error) saved++
          })
          .catch((err) => {
            if (err.name !== 'AbortError') failure ??= err
          }),
      ),
    ).finally(() => {
      if (!single && saved) notify(`${saved} study pack${saved === 1 ? '' : 's'} finished and saved to your library`)
      if (failure && (single || !saved)) fail(failure.message)
      setResumingJob(null)
      billing.refresh()
    })
    // Runs once on load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // A file shared into the installed app from another app's Share menu.
  useEffect(() => {
    takeSharedFile().then((shared) => {
      if (shared?.file) handleFile(shared.file)
      else if (shared?.error) fail(shared.error)
    })
    // Runs once on load; takeSharedFile clears ?share so it can't repeat.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Scanned or photographed notes, and pasted text (Max): see ScanPanel.
  const [scan, setScan] = useState(null) // { kind, fileName, pageCount, getPage, close }
  const [scanProgress, setScanProgress] = useState(null)
  const [scanError, setScanError] = useState(null)
  const [pasting, setPasting] = useState(false)
  const [youtube, setYoutube] = useState(null) // null, or { busy, error } while the YouTube panel is open
  const scanAbort = useRef(null)
  const canScan = auth.user ? (currentPlan ? Boolean(currentPlan.scans) : null) : null
  // Scanned pages read per pack: Pro 10, Max 40.
  const scanPageLimit = currentPlan?.scanPages || MAX_SCAN_PAGES
  const canPaste = auth.user ? (currentPlan ? Boolean(currentPlan.paste) : null) : null

  function showScan(next) {
    Promise.resolve()
      .then(() => scan?.close())
      .catch(() => {})
    setPasting(false)
    setYoutube(null)
    setScanError(null)
    setError('')
    setStatus('idle')
    setScan(next)
  }

  async function readScanned() {
    scanAbort.current = new AbortController()
    setScanError(null)
    setScanProgress({ done: 0, total: Math.min(scan.pageCount, 40) })
    try {
      const notes = await readScan(scan, {
        pageCount: Math.min(scan.pageCount, scanPageLimit),
        onProgress: setScanProgress,
        signal: scanAbort.current.signal,
      })
      setScan(null)
      setFileName(notes.fileName)
      setResult(notes)
      navigate('notes')
    } catch (err) {
      if (err.status === 401) auth.expire()
      if (err.name !== 'AbortError') setScanError({ message: err.message, reason: err.reason, resetsAt: err.resetsAt })
    } finally {
      setScanProgress(null)
      billing.refresh()
    }
  }

  async function openYoutube(url) {
    setYoutube({ busy: true, error: null })
    try {
      const notes = await youtubeNotes(url)
      setYoutube(null)
      setFileName(notes.fileName)
      setResult(notes)
      navigate('notes')
    } catch (err) {
      if (err.status === 401) auth.expire()
      setYoutube({ busy: false, error: { message: err.message, reason: err.reason, resetsAt: err.resetsAt } })
    }
  }

  function openPasted(text) {
    setPasting(false)
    const notes = pastedResult(text)
    setFileName(notes.fileName)
    setResult(notes)
    navigate('notes')
  }

  async function handleFile(fileOrFiles) {
    const files = Array.isArray(fileOrFiles) ? fileOrFiles : [fileOrFiles]
    if (files.every(isImageFile)) return showScan(photos(files))
    if (files.length > 1) return fail('Choose one PDF or PowerPoint file, or several photos of your notes.')
    const file = files[0]

    const validationError = validateFile(file)
    if (validationError) return fail(validationError)

    setFileName(file.name)
    setError('')
    setStatus('parsing')
    markPendingUpload('reading')
    try {
      setResult(await parseDocument(file))
      setStatus('idle')
      navigate('notes')
    } catch (err) {
      if (err instanceof ScannedPdfError) {
        return scannedPdf(file)
          .then(showScan)
          .catch(() => fail('This PDF is scanned, and it couldn’t be opened for reading.'))
      }
      console.error(err)
      fail(friendlyError(err, 'Something went wrong reading that file.'))
    } finally {
      clearPendingUpload()
    }
  }


  function reset() {
    generateAbort.current?.abort()
    batchAbort.current?.abort()
    setStatus('idle')
    setResult(null)
    setError('')
    setGuide(null)
    setActiveEntryId(null)
    setGenerateError(null)
    setReviewedCards(new Set())
    setQuizAnswers(new Map())
    setPackSource(null)
    navigate('home')
  }

  const moduleTitles = guide?.modules.map((m) => m.title) ?? []
  const isStudyView = guide && ['guide', 'flashcards', 'quiz', 'theory', 'progress', 'map'].includes(view)

  // The glow at the top of the page takes the open pack's course colour.
  const washCourse = isStudyView ? guide.course?.trim() || guide.title : ''
  useEffect(() => {
    if (!washCourse) return
    const root = document.documentElement
    const { wash, washDark } = courseWash(washCourse)
    root.style.setProperty('--wash', wash)
    root.style.setProperty('--wash-dark', washDark)
    return () => {
      root.style.removeProperty('--wash')
      root.style.removeProperty('--wash-dark')
    }
  }, [washCourse])
  useEffect(() => {
    if (isStudyView) preloadPackViews()
  }, [isStudyView])

  function practiseTopic(moduleIndex) {
    const ids = practiceQuestions(questions, moduleIndex, quizResults.results).map((q) => q.id)
    // A fresh go at each question.
    clearAnswers(ids)
    setPractice({ moduleIndex, ids, title: guide.modules[moduleIndex]?.title, nonce: Date.now() })
    navigate('quiz')
  }
  // "Practise it" on a quiz topic in the Today screen's weak topics: that
  // pack's quiz, on that module only.
  function practiseTopicIn(entry, moduleIndex) {
    openFromLibrary(entry, 'quiz')
    const ids = practiceQuestions(buildQuiz(entry.guide), moduleIndex, readQuizResults()[entry.fingerprint] ?? {}).map((q) => q.id)
    setPractice({ moduleIndex, ids, title: entry.guide.modules[moduleIndex]?.title, nonce: Date.now() })
  }
  function reviewTopicCards(moduleIndex) {
    setCardFocus({ moduleIndex, nonce: Date.now() })
    navigate('flashcards')
  }
  function askAboutTopic(module) {
    setAskPrefill({
      text: `I keep getting “${module.title}” wrong. Explain it simply, then ask me one quick question to check I understand.`,
      nonce: Date.now(),
    })
    setAskOpen(true)
  }

  // Neo marking written answers (Theory.jsx): in packs and in WAEC theory practice.
  const markingNeo = AI_GENERATION_ENABLED
    ? {
        signedIn: Boolean(auth.user),
        authReady: auth.ready,
        online,
        canUpgrade: Boolean(billing.billing?.paymentsEnabled) && billing.billing?.plan !== 'max',
        onOpenPlans: () => navigate('plans'),
      }
    : null

  return (
    <div className="min-h-screen">
      {/* Page views per screen (src/lib/analytics.js). */}
      <Analytics route={analyticsPath(view)} path={analyticsPath(view)} beforeSend={cleanAnalyticsEvent} />
      <AppHeader
        view={view}
        onNavigate={navigate}
        onReset={reset}
        hasNotes={Boolean(result)}
        guide={guide}
        counts={{ flashcards: cards.length, quiz: questions.length, theory: theoryItems.length, weak: insight?.weak ?? 0 }}
        libraryCount={library.entries.length}
        user={auth.user}
        showSignIn={SIGN_IN_ENABLED && auth.ready}
        onSignOut={signOut}
        billing={billing.billing}
        focusTimer={focus.timerState}
      />

      {!online && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900" role="status">
          <WifiOff className="mr-1.5 inline size-4 align-[-3px]" aria-hidden />
          You’re offline. Your saved packs still work; generating and syncing need internet.
        </div>
      )}

      <main className={`mx-auto px-4 pb-24 sm:px-6 ${view === 'home' && !auth.user ? 'max-w-5xl pt-12 sm:pt-20' : 'max-w-5xl pt-8 sm:pt-10'}`}>
        <div key={view} className="animate-page-in">
          {/* "New in StudyPack", for students who've been here before. */}
          {/* "Get started" for new students; "New in StudyPack" for students who've been here before. */}
          {view === 'home' && auth.user && <HomeGreeting user={auth.user} className="mb-6" />}
          {view === 'home' && auth.user && examEve && (
            <HomeExams
              exams={exams}
              entries={library.entries}
              online={online}
              onOpenPack={openFromLibrary}
              onOpenPaper={(id) => {
                setPaperLink(id)
                navigate('solve')
              }}
              onOpenBank={() => {
                navigate('solve')
                scrollWhenShown('#bank-heading')
              }}
              onPractiseTopic={practiseTopicIn}
              onPlan={() => {
                navigate('today')
                scrollWhenShown('#exam-plan')
              }}
              className="mb-6"
            />
          )}
          {view === 'home' && auth.user && (
            <HomePickUp
              entries={library.entries}
              onOpenPack={openFromLibrary}
              onOpenPaper={(id) => {
                setPaperLink(id)
                navigate('solve')
              }}
              className="mb-6"
            />
          )}
          {view === 'home' && auth.user && !examEve && (
            <HomeExams
              exams={exams}
              entries={library.entries}
              online={online}
              onOpenPack={openFromLibrary}
              onOpenPaper={(id) => {
                setPaperLink(id)
                navigate('solve')
              }}
              onOpenBank={() => {
                navigate('solve')
                scrollWhenShown('#bank-heading')
              }}
              onPractiseTopic={practiseTopicIn}
              onPlan={() => {
                navigate('today')
                scrollWhenShown('#exam-plan')
              }}
              className="mb-6"
            />
          )}
          {view === 'home' && auth.user && (
            <GettingStarted
              signedIn
              packs={library.entries.length}
              xp={focus.xp}
              onNavigate={navigate}
              onUpload={() => {
                const drop = document.querySelector('[aria-label^="Upload lecture notes"]')
                drop?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                drop?.focus({ preventScroll: true })
              }}
              className="mb-6"
            />
          )}
          {view === 'home' &&
            (auth.user || library.entries.length > 0) &&
            !checklist(readStart(), { signedIn: Boolean(auth.user), packs: library.entries.length, xp: focus.xp }).show && (
              <WhatsNew view={view} onNavigate={navigate} className="mb-6" />
            )}

          {view === 'home' && (focus.xp > 0 || focus.timer || library.entries.length > 0) && (
            <TodayStrip focus={focus} streak={streak} onOpen={() => navigate('today')} nextExam={exams[0]} />
          )}

          {view === 'today' && (
            <Today
              focus={focus}
              streak={streak}
              entries={library.entries}
              openTopic={guide?.topic}
              onOpenPack={openFromLibrary}
              onNewPack={reset}
              due={due}
              onReviewDue={reviewDueCards}
              announcement={<WhatsNew view={view} onNavigate={navigate} />}
              hasExams={exams.length > 0}
              signedIn={Boolean(auth.user)}
              sound={studySound}
              shareStreak={
                streak.count >= 2
                  ? {
                      text: streakMessage({ streak: streak.count, level: focus.level.level }),
                      url: streakUrl({
                        streak: streak.count,
                        level: focus.level.level,
                        hours: Object.values(focus.days).reduce((n, m) => n + m, 0) / 60,
                        ref: inviteCode ?? 'share-streak',
                      }),
                    }
                  : null
              }
              reminders={
                auth.user ? (
                  <>
                    <Reminders user={auth.user} />
                    <WeeklyEmail user={auth.user} />
                  </>
                ) : null
              }
              weakTopics={
                <WeakTopics
                  entries={library.entries}
                  online={online}
                  onOpenPack={openFromLibrary}
                  onOpenPaper={(id) => {
                    setPaperLink(id)
                    navigate('solve')
                  }}
                  onPractiseTopic={practiseTopicIn}
                />
              }
              classes={auth.user ? <ClassCard onOpen={() => navigate('class')} /> : null}
              plan={
                <ExamPlan
                  exams={exams}
                  tasks={planTasks}
                  done={examPlan.done}
                  courses={courses}
                  today={examPlan.today}
                  onAddExam={examPlan.addExam}
                  onRemoveExam={examPlan.removeExam}
                  onToggle={togglePlanTask}
                  onStart={startPlanTask}
                />
              }
            />
          )}

          {view === 'home' && (
            <Landing
              onFile={handleFile}
              onTrySample={loadSample}
              onBrowseShared={() => navigate('explore')}
              onExams={() => navigate('exams')}
              onSolve={AI_GENERATION_ENABLED ? () => navigate('solve') : undefined}
              onPaste={() => {
                showScan(null)
                setPasting(true)
              }}
              onYoutube={() => {
                showScan(null)
                setYoutube({ busy: false, error: null })
              }}
              panel={
                scan ? (
                  <ScanPanel
                    scan={scan}
                    progress={scanProgress}
                    error={scanError}
                    allowed={canScan}
                    maxPages={scanPageLimit}
                    signedIn={Boolean(auth.user)}
                    onRead={readScanned}
                    onCancel={() => scanAbort.current?.abort()}
                    onClose={() => showScan(null)}
                    onOpenPlans={() => navigate('plans')}
                  />
                ) : youtube ? (
                  <YoutubePanel
                    signedIn={Boolean(auth.user)}
                    limits={currentPlan && { perWindow: currentPlan.youtubePerWindow, perMonth: currentPlan.youtubePerMonth }}
                    busy={youtube.busy}
                    error={youtube.error}
                    onSubmit={openYoutube}
                    onClose={() => setYoutube(null)}
                    onOpenPlans={() => navigate('plans')}
                  />
                ) : pasting ? (
                  <PastePanel
                    allowed={canPaste}
                    signedIn={Boolean(auth.user)}
                    onSubmit={openPasted}
                    onClose={() => setPasting(false)}
                    onOpenPlans={() => navigate('plans')}
                  />
                ) : null
              }
              status={status}
              resumingJob={resumingJob}
              onCancelResume={() => resumeAbort.current?.abort()}
              fileName={fileName}
              error={error}
              recent={library.entries.slice(0, 3)}
              libraryCount={library.entries.length}
              onOpenPack={openFromLibrary}
              onDeletePack={deleteFromLibrary}
              onViewLibrary={() => navigate('library')}
              feed={
                auth.user ? (
                  <HomeFeed
                    entries={library.entries}
                    online={online}
                    onOpenPack={openFromLibrary}
                    onViewLibrary={() => navigate('library')}
                    onOpenPaper={(id) => {
                      setPaperLink(id)
                      navigate('solve')
                    }}
                    onOpenBank={() => {
                      navigate('solve')
                      scrollWhenShown('#bank-heading')
                    }}
                  />
                ) : null
              }
            />
          )}

          {view === 'plans' && (
            <LoadBoundary onClose={() => navigate('home')}>
              <Suspense fallback={<SkeletonPage label="Loading plans" />}>
                <Plans
                  billing={billing.billing}
                  user={auth.user}
                  showSignIn={SIGN_IN_ENABLED && auth.ready}
                  onError={(message) => notify(message, { tone: 'error' })}
                  onRedeemed={(state) => {
                    billing.refresh()
                    notify(`You’re on ${state.plans.find((p) => p.id === state.plan)?.name}. Thank you!`)
                  }}
                />
              </Suspense>
            </LoadBoundary>
          )}
          {view === 'plans' && (
            <div className="mt-8 space-y-4">
              <FeelSettings />
              <ReportProblem />
            </div>
          )}

          {view === 'exams' && (
            <LoadBoundary onClose={() => navigate('home')}>
              <Suspense fallback={<SkeletonPage label="Loading exam prep" />}>
                <ExamPrep
                  onStudied={streak.studied}
                  inviteCode={inviteCode}
                  linkedExam={linkedMock}
                  neo={markingNeo}
                />
              </Suspense>
            </LoadBoundary>
          )}

          {view === 'explore' && (
            <LoadBoundary onClose={() => navigate('home')}>
              <Suspense fallback={<SkeletonPage label="Loading packs" />}>
                <PackLibrary
                  shared={shared}
                  user={auth.user}
                  showSignIn={SIGN_IN_ENABLED && auth.ready}
                  ownPrints={ownPrints}
                  busyId={sharedBusy}
                  error={sharedError}
                  onAdd={addFromShared}
                  onRemove={removeFromShared}
                  highlightId={pendingPack}
                  inviteCode={inviteCode}
                  onNewPack={reset}
                  onOpenPlans={() => navigate('plans')}
                  canUpgrade={Boolean(billing.billing?.paymentsEnabled) && billing.billing?.plan !== 'max'}
                />
              </Suspense>
            </LoadBoundary>
          )}

          {view === 'stats' && auth.user?.isAdmin && (
            <LoadBoundary onClose={() => navigate('home')}>
              <Suspense fallback={<SkeletonPage label="Loading stats" />}>
                <ReferralStats />
              </Suspense>
            </LoadBoundary>
          )}

          {view === 'solve' && (
            <LoadBoundary onClose={() => navigate('home')}>
              <Suspense fallback={<SkeletonPage label="Loading past questions" />}>
                <PastQuestions
                  signedIn={Boolean(auth.user)}
                  authReady={auth.ready}
                  online={online}
                  entries={library.entries}
                  canUpgrade={Boolean(billing.billing?.paymentsEnabled) && billing.billing?.plan !== 'max'}
                  onOpenPlans={() => navigate('plans')}
                  onOpenPack={openFromLibrary}
                  paperId={paperLink}
                  onPaperOpened={() => setPaperLink(null)}
                  inviteCode={inviteCode}
                />
              </Suspense>
            </LoadBoundary>
          )}

          {view === 'class' && (
            <LoadBoundary onClose={() => navigate('home')}>
              <Suspense fallback={<SkeletonPage label="Loading your class" />}>
                <ClassBoard
                  user={auth.user}
                  authReady={auth.ready}
                  online={online}
                  entries={library.entries}
                  linkId={classLink}
                  onLinkUsed={forgetClassLink}
                  onAddPack={(classGuide) => loadGuide(classGuide, 'Class pack')}
                  onOpenPack={openFromLibrary}
                />
              </Suspense>
            </LoadBoundary>
          )}

          {view === 'library' && (
            <Library
              entries={library.entries}
              activeId={activeEntryId}
              onOpen={openFromLibrary}
              onDelete={deleteFromLibrary}
              onAddNew={reset}
              user={auth.user}
              showSignIn={SIGN_IN_ENABLED && auth.ready}
              sync={library.sync}
              onSyncNow={library.syncNow}
              onBrowseShared={() => navigate('explore')}
              sharedPrints={sharedPrints}
              onShare={shareToLibrary}
              streak={streak}
              onAsk={AI_GENERATION_ENABLED ? () => setLibraryAskOpen(true) : undefined}
              onSolve={AI_GENERATION_ENABLED ? () => navigate('solve') : undefined}
            />
          )}

          {view === 'notes' && result && (
            <ExtractedPreview
              result={result}
              hasGuide={Boolean(guide)}
              onViewGuide={() => navigate('guide')}
              onOpenSource={(refs) => openViewer(notesSource, refs)}
            >
              {AI_GENERATION_ENABLED ? (
                <AiGenerate
                  onGenerate={() => handleGenerate()}
                  split={parts && {
                    parts,
                    unit: result.type === 'pptx' ? 'Slides' : 'Pages',
                    done: doneParts.result === result ? doneParts.numbers : new Set(),
                    generating: generatingPart,
                    onGenerate: handleGenerate,
                    batch: batch?.result === result ? batch : null,
                    // Making every part at once is for paid plans (batchParts).
                    onGenerateAll: currentPlan?.batchParts ? generateAllParts : null,
                    onOpenPlans: billing.billing?.paymentsEnabled ? () => navigate('plans') : null,
                    onCancelAll: () => batchAbort.current?.abort(),
                    onOpenLibrary: () => navigate('library'),
                  }}
                  onCancel={() => generateAbort.current?.abort()}
                  isGenerating={isGenerating}
                  error={generateError}
                  signedIn={Boolean(auth.user)}
                  authReady={auth.ready}
                  billing={billing.billing}
                  onOpenPlans={() => navigate('plans')}
                  diagrams={{
                    pages: diagramPages,
                    limit: diagramLimit,
                    unit: result.type === 'pptx' ? 'slide' : 'page',
                    send: sendDiagrams,
                    onToggle: setSendDiagrams,
                  }}
                />
              ) : (
                <p className="card p-6 text-sm text-stone-600">Generating study packs is turned off on this server.</p>
              )}
            </ExtractedPreview>
          )}

          {isStudyView && (
            <SourceContext value={sourceContext}>
            <div className="space-y-8">
              <GuideHero
                guide={guide}
                fileName={fileName}
                compact={view !== 'guide'}
                counts={{ flashcards: cards.length, quiz: questions.length, theory: theoryItems.length }}
                onNavigate={navigate}
              />
              <LoadBoundary onClose={() => navigate('home')}>
              <Suspense fallback={<SkeletonPage label="Loading your pack" />}>
              {view === 'guide' && <StudyGuide guide={guide} />}
              {view === 'map' && (
                <LoadBoundary onClose={() => navigate('guide')}>
                  <Suspense fallback={null}>
                    <MindMap
                      guide={guide}
                      shareUrl={shareUrl({ ref: inviteCode ?? 'share-map' })}
                      onOpenModule={(index) => {
                        navigate('guide')
                        setTimeout(() => document.getElementById(`module-${index + 1}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120)
                      }}
                    />
                  </Suspense>
                </LoadBoundary>
              )}
              {view === 'flashcards' && (
                <Flashcards
                  cards={cards}
                  modules={moduleTitles}
                  reviewed={reviewedCards}
                  onReview={markReviewed}
                  onResetProgress={() => setReviewedCards(new Set())}
                  memory={cardMemory}
                  streak={streak}
                  onStudied={streak.studied}
                  focus={cardFocus}
                  onFocused={() => setCardFocus(null)}
                  reviewDue={reviewDue}
                />
              )}
              {view === 'theory' && (
                <Theory
                  items={theoryItems}
                  modules={moduleTitles}
                  onStudied={streak.studied}
                  neo={markingNeo}
                />
              )}
              {view === 'quiz' && (
                <Quiz
                  questions={questions}
                  modules={moduleTitles}
                  answers={quizAnswers}
                  onAnswer={recordAnswer}
                  onClearAnswers={clearAnswers}
                  onStudied={streak.studied}
                  practice={practice}
                  onPracticeStarted={() => setPractice(null)}
                  onExamResults={quizResults.record}
                  share={{ label: packLabel(guide), url: shareUrl({ packId: sharedGuideId, ref: inviteCode ?? 'share-score' }) }}
                  canRate={Boolean(auth.user)}
                  neo={
                    AI_GENERATION_ENABLED
                      ? {
                          guide,
                          signedIn: Boolean(auth.user),
                          authReady: auth.ready,
                          online,
                          canUpgrade: Boolean(billing.billing?.paymentsEnabled) && billing.billing?.plan !== 'max',
                          onOpenPlans: () => navigate('plans'),
                          onAskMore: (text) => {
                            setAskPrefill({ text, nonce: Date.now() })
                            setAskOpen(true)
                          },
                        }
                      : null
                  }
                />
              )}
              {view === 'progress' && (
                <Progress
                  insight={insight}
                  canAsk={AI_GENERATION_ENABLED}
                  onPractise={practiseTopic}
                  onReviewCards={reviewTopicCards}
                  onAsk={askAboutTopic}
                />
              )}
              </Suspense>
              </LoadBoundary>
            </div>
            </SourceContext>
          )}
        </div>
      </main>

      {view === 'library' && libraryAskOpen && AI_GENERATION_ENABLED && (
        <LoadBoundary onClose={() => setLibraryAskOpen(false)}>
          <Suspense fallback={null}>
            <AskPanel
              packKey="library"
              library={{
                entries: library.entries,
                onOpenPack: (entry) => {
                  setLibraryAskOpen(false)
                  openFromLibrary(entry)
                },
              }}
              signedIn={Boolean(auth.user)}
              authReady={auth.ready}
              online={online}
              canUpgrade={Boolean(billing.billing?.paymentsEnabled) && billing.billing?.plan !== 'max'}
              onOpenPlans={() => {
                setLibraryAskOpen(false)
                navigate('plans')
              }}
              onClose={() => setLibraryAskOpen(false)}
            />
          </Suspense>
        </LoadBoundary>
      )}

      {isStudyView &&
        AI_GENERATION_ENABLED &&
        (askOpen ? (
          <LoadBoundary onClose={() => setAskOpen(false)}>
            <Suspense fallback={null}>
              <AskPanel
                key={packKey}
                guide={guide}
                source={guideSource}
                packKey={packKey}
                initialQuestion={askPrefill}
                signedIn={Boolean(auth.user)}
                authReady={auth.ready}
                online={online}
                canUpgrade={Boolean(billing.billing?.paymentsEnabled) && billing.billing?.plan !== 'max'}
                onOpenSource={(refs) => openViewer(guideSource, refs)}
                onOpenPlans={() => {
                  setAskOpen(false)
                  navigate('plans')
                }}
                onClose={() => setAskOpen(false)}
              />
            </Suspense>
          </LoadBoundary>
        ) : (
          <button
            type="button"
            onClick={() => setAskOpen(true)}
            // On phones it would sit on the flashcard and quiz answer buttons,
            // so there it's on the other screens only (Guide is one tap away).
            className={`ask-neo-fab fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 items-center gap-2 rounded-full bg-brand-600 py-3 pr-5 pl-4 text-sm font-semibold text-white shadow-elevated ring-4 ring-white/70 transition hover:bg-brand-700 active:scale-95 sm:right-6 md:bottom-6 ${
              view === 'flashcards' || view === 'quiz' ? 'hidden md:inline-flex' : 'inline-flex'
            }`}
          >
            <MessageCircleQuestion className="size-5" strokeWidth={2.25} aria-hidden />
            Ask Neo
          </button>
        ))}

      {viewer && (
        <LoadBoundary key={viewer.target.nonce} onClose={() => setViewer(null)}>
          <Suspense fallback={null}>
            <SourceSheet source={viewer.source} target={viewer.target} onClose={() => setViewer(null)} />
          </Suspense>
        </LoadBoundary>
      )}

      <BottomNav view={view} onNavigate={navigate} focusTimer={focus.timerState} dueTotal={due.total} />

      <Toast
        toast={toast}
        onDismiss={dismissToast}
        clearOfChat={AI_GENERATION_ENABLED && ((isStudyView && askOpen) || (view === 'library' && libraryAskOpen))}
      />
    </div>
  )
}
