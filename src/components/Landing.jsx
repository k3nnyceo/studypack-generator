import { ArrowRight, BookOpen, ChevronDown, ClipboardType, FileQuestion, GraduationCap, LibraryBig, MonitorPlay, Layers, ListChecks, Loader2, Lock, Sparkles, TriangleAlert, Upload, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { PackCard } from './Library.jsx'
import { InstallCard } from './InstallApp.jsx'
import UploadDropzone from './UploadDropzone.jsx'
import { AI_GENERATION_ENABLED, DISCORD_URL, SIGN_IN_ENABLED, X_URL } from '../config.js'
import { useEmailSignIn } from '../lib/auth.js'
import { Badge, Button } from './ui.jsx'

const STEPS = [
  {
    icon: Upload,
    title: 'Upload your notes',
    body: 'Drop in lecture slides (PPTX) or PDF notes. Text is extracted right in your browser.',
  },
  {
    icon: Sparkles,
    title: 'Generate your study pack',
    body: 'One click writes summaries, key terms, worked examples, flashcards and a quiz from your notes.',
  },
  {
    icon: ListChecks,
    title: 'Study and self-test',
    body: 'Work through summaries, flip flashcards and take quizzes with instant feedback.',
  },
]

// The plain exam pages search engines list (src/lib/examPages.js).
const EXAM_LINKS = [
  { href: '/jamb-practice.html', label: 'JAMB' },
  { href: '/waec-practice.html', label: 'WAEC' },
  { href: '/post-utme-practice.html', label: 'Post-UTME' },
]

const FAQ = [
  {
    q: 'Is StudyPack free?',
    a: 'Yes. The free plan makes study packs from your notes every month, and JAMB, WAEC and Post-UTME mocks are free with no sign-up. Paid plans give you more each month.',
  },
  {
    q: 'Are the JAMB and WAEC questions real past questions?',
    a: 'No. StudyPack wrote them on common syllabus topics, and every answer is explained. StudyPack isn’t connected to JAMB, WAEC or any university.',
    links: EXAM_LINKS,
  },
  {
    q: 'How do I pay, and will it renew by itself?',
    a: 'You pay in naira through Paystack, from the Plans page. A payment covers 30 days and only renews if you turn on auto-renew. The semester pass never renews by itself.',
  },
  {
    q: 'Will it work on my phone?',
    a: 'Yes. It runs in your phone’s browser, and you can add it to your home screen like an app.',
  },
  {
    q: 'What happens to my notes?',
    a: 'Your file is opened on your device. What’s needed to write your pack, such as its text, goes to our AI provider.',
    links: [{ href: '/privacy.html', label: 'Read the privacy policy' }],
  },
  {
    q: 'Can the AI make mistakes?',
    a: 'Yes. Check anything important against your lecture notes, especially formulas, dates and figures.',
  },
]

const FEATURES = [
  {
    icon: BookOpen,
    title: 'Structured study guides',
    body: 'Module-by-module summaries, key definitions and worked examples with solutions you reveal when ready.',
  },
  {
    icon: Layers,
    title: 'Flashcards that stick',
    body: 'Flip, shuffle and filter by topic, with progress tracking so you know what you’ve covered.',
  },
  {
    icon: ListChecks,
    title: 'Quizzes that teach',
    body: 'Instant feedback, clear explanations and a “retry what I missed” round to close the gaps.',
  },
]

export default function Landing({
  onFile,
  onTrySample,
  onBrowseShared,
  onExams,
  onSolve,
  onPaste,
  onYoutube,
  panel,
  status,
  resumingJob,
  onCancelResume,
  fileName,
  error,
  recent,
  libraryCount,
  onOpenPack,
  onDeletePack,
  onViewLibrary,
  greeting,
  feed,
}) {
  // Signed in: a greeting, a slim upload row and the home feed
  // (src/components/HomeFeed.jsx) instead of the pitch.
  const home = Boolean(feed)
  const chip = home ? { variant: 'soft', size: 'sm' } : { variant: 'ghost' }
  const emailSignIn = useEmailSignIn()
  // On a phone, messages under the dropzone are below the fold; bring a new
  // one into view, or it looks like nothing happened.
  const messageRef = useRef(null)
  const message = resumingJob ? 'resuming' : status === 'error' ? error : ''
  useEffect(() => {
    const el = messageRef.current
    if (!message || !el) return
    // After the first paint, so it isn't undone by the browser restoring scroll on reload.
    const frame = requestAnimationFrame(() => {
      const { top, bottom } = el.getBoundingClientRect()
      if (top < 0 || bottom > window.innerHeight) el.scrollIntoView({ block: 'center' })
    })
    return () => cancelAnimationFrame(frame)
  }, [message])

  return (
    <div className={home ? 'space-y-10' : 'space-y-20 sm:space-y-28'}>
      <section className={home ? 'mx-auto max-w-3xl' : 'mx-auto max-w-3xl text-center'}>
        {home ? (
          greeting
        ) : (
          <>
        <Badge tone="brand" className="mb-4 px-3 py-1 sm:mb-6">
          <Lock className="size-3" strokeWidth={2.75} aria-hidden />
          {/* With AI on, extracted text goes to Claude, so only claim what stays true. */}
          {AI_GENERATION_ENABLED
            ? `${!SIGN_IN_ENABLED ? 'No sign-up needed' : emailSignIn ? 'Free with Google or email sign-in' : 'Free with Google sign-in'} · your files are read on your device`
            : 'Private by design: your files stay on your device'}
        </Badge>
        <h1 className="text-4xl leading-[1.05] font-extrabold tracking-tight text-balance text-stone-900 sm:text-6xl">
          Turn lecture notes into a{' '}
          <span className="bg-gradient-to-r from-brand-600 via-brand-500 to-brand-700 bg-clip-text text-transparent">
            study pack
          </span>{' '}
          you’ll actually use
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-pretty text-stone-600 sm:mt-6 sm:text-lg">
          Summaries, key definitions, worked examples, flashcards and quizzes, all built from your own course
          material.
        </p>
          </>
        )}

        <div className={home ? 'mt-5 text-left' : 'mt-6 text-left sm:mt-10'}>
          <UploadDropzone onFile={onFile} disabled={status === 'parsing'} compact={home} />
        </div>

        {/* Wraps onto more lines instead of running off a narrow screen; one sideways row on the home feed. */}
        <div
          className={
            home
              ? 'no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 [&>button]:shrink-0'
              : 'mt-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-2.5 sm:mt-6'
          }
        >
          {!home && <span className="w-full text-sm text-stone-500 max-sm:hidden sm:w-auto sm:pr-1">No notes handy?</span>}
          {!home && (
            <Button variant="soft" icon={Sparkles} onClick={onTrySample} disabled={status === 'parsing'}>
              Try a sample study pack
            </Button>
          )}
          <Button {...(home ? chip : { variant: 'soft' })} icon={GraduationCap} onClick={onExams} disabled={status === 'parsing'}>
            JAMB, WAEC & Post-UTME
          </Button>
          <Button {...chip} icon={LibraryBig} onClick={onBrowseShared} disabled={status === 'parsing'}>
            Browse ready-made packs
          </Button>
          {onSolve && (
            <Button {...chip} icon={FileQuestion} onClick={onSolve} disabled={status === 'parsing'}>
              Solve past questions
            </Button>
          )}
          <Button {...chip} icon={MonitorPlay} onClick={onYoutube} disabled={status === 'parsing'}>
            YouTube link
          </Button>
          <Button {...chip} icon={ClipboardType} onClick={onPaste} disabled={status === 'parsing'}>
            Paste text
          </Button>
        </div>

        {/* Scanned notes to read, or text to paste (src/components/ScanPanel.jsx). */}
        {panel}

        <div ref={messageRef}>
          {resumingJob && (
            <div
              className="mt-5 flex items-start gap-3 rounded-xl bg-brand-50 p-4 text-left text-sm text-brand-900 ring-1 ring-brand-200"
              role="status"
            >
              <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-brand-600" aria-hidden />
              <div className="min-w-0 flex-1">
                {resumingJob.count > 1 ? (
                  <>
                    <p className="font-semibold">Finishing {resumingJob.count} study packs…</p>
                    <p className="mt-0.5 break-words text-brand-800/80">
                      {resumingJob.fileName ? `${resumingJob.fileName} · they’re` : 'They’re'} saved to your library as they’re
                      ready.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-semibold">Finishing your study pack…</p>
                    <p className="mt-0.5 break-words text-brand-800/80">
                      {resumingJob.fileName ? `${resumingJob.fileName} · it opens` : 'It opens'} here as soon as it’s ready.
                    </p>
                  </>
                )}
                <Button size="sm" variant="ghost" icon={X} onClick={onCancelResume} className="mt-2 -ml-3">
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {status === 'parsing' && (
            <div className="mt-5 flex items-center justify-center gap-2.5 text-sm text-stone-600" role="status">
              <Loader2 className="size-4 animate-spin text-brand-600" aria-hidden />
              Reading <span className="font-semibold text-stone-800">{fileName}</span>…
            </div>
          )}

          {status === 'error' && (
            <div
              className="mt-5 flex gap-3 rounded-xl bg-rose-50 p-4 text-left text-sm whitespace-pre-line text-rose-900 ring-1 ring-rose-200"
              role="alert"
            >
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-rose-600" aria-hidden />
              <div>{error}</div>
            </div>
          )}
        </div>
      </section>

      {home && feed}

      {!home && recent.length > 0 && (
        <section aria-labelledby="recent-packs" className="-mt-8 sm:-mt-12">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 id="recent-packs" className="text-sm font-semibold tracking-[0.08em] text-stone-500 uppercase">
              Pick up where you left off
            </h2>
            <button
              type="button"
              onClick={onViewLibrary}
              className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 transition hover:text-brand-800"
            >
              {libraryCount > recent.length ? `View all ${libraryCount}` : 'Open library'}
              <ArrowRight className="size-4" aria-hidden />
            </button>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recent.map((entry) => (
              <PackCard
                key={entry.id}
                entry={entry}
                showCourse
                onOpen={() => onOpenPack(entry)}
                onDelete={() => onDeletePack(entry)}
              />
            ))}
          </ul>
        </section>
      )}

      {!home && <InstallCard />}

      {!home && (
      <section aria-labelledby="how-it-works">
        <h2 id="how-it-works" className="text-center text-sm font-semibold tracking-[0.08em] text-stone-500 uppercase">
          How it works
        </h2>
        <ol className="mt-8 grid gap-4 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title} className="card relative p-6">
              <span className="absolute top-6 right-6 text-xs font-semibold text-stone-500 tabular-nums">Step {i + 1}</span>
              <span className="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
                <step.icon className="size-5" strokeWidth={2} aria-hidden />
              </span>
              <h3 className="mt-4 font-semibold text-stone-900">{step.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-stone-500">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>
      )}

      {!home && (
      <section aria-labelledby="features" className="rounded-3xl bg-stone-900 px-6 py-12 text-white sm:px-12 sm:py-16">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.08em] text-brand-300 uppercase">Everything in one place</p>
          <h2 id="features" className="mt-3 text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            Three ways to learn the same material
          </h2>
        </div>
        <div className="mt-10 grid gap-8 sm:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title}>
              <span className="flex size-10 items-center justify-center rounded-xl bg-white/10 text-brand-200 ring-1 ring-white/15">
                <f.icon className="size-5" strokeWidth={2} aria-hidden />
              </span>
              <h3 className="mt-4 font-semibold">{f.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-stone-300">{f.body}</p>
            </div>
          ))}
        </div>
      </section>
      )}

      {!home && (
      <section aria-labelledby="faq" className="mx-auto w-full max-w-3xl">
        <h2 id="faq" className="text-center text-2xl font-bold tracking-tight text-balance text-stone-900 sm:text-3xl">
          Common questions
        </h2>
        <div className="card mt-6 divide-y divide-stone-200 px-5 sm:px-6">
          {FAQ.map((item) => (
            <details key={item.q} className="group">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-semibold text-stone-900 [&::-webkit-details-marker]:hidden">
                {item.q}
                <ChevronDown className="size-5 shrink-0 text-stone-500 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <p className="pb-4 text-sm leading-relaxed text-stone-600">{item.a}</p>
              {item.links && (
                <p className="-mt-2 flex flex-wrap gap-x-5 pb-2 text-sm">
                  {item.links.map((l) => (
                    <a key={l.href} href={l.href} className="inline-flex h-10 items-center font-semibold text-brand-700 underline-offset-2 hover:underline">
                      {l.label}
                    </a>
                  ))}
                </p>
              )}
            </details>
          ))}
        </div>
      </section>
      )}

      <footer className="border-t border-stone-200 pt-8 text-center text-sm text-stone-500">
        <p>StudyPack · Built for students who’d rather understand than cram.</p>
        <p className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-2">
          {EXAM_LINKS.map((l) => (
            <a key={l.href} href={l.href} className="font-medium text-stone-600 underline-offset-2 hover:text-stone-900 hover:underline">
              {l.label} practice
            </a>
          ))}
        </p>
        <p className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-2">
          <a href="/privacy.html" className="font-medium text-stone-600 underline-offset-2 hover:text-stone-900 hover:underline">
            Privacy
          </a>
          <a href="/terms.html" className="font-medium text-stone-600 underline-offset-2 hover:text-stone-900 hover:underline">
            Terms
          </a>
          <a href="mailto:amulukyle1234@gmail.com" className="font-medium text-stone-600 underline-offset-2 hover:text-stone-900 hover:underline">
            Contact
          </a>
          {DISCORD_URL && (
            <a href={DISCORD_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-stone-600 underline-offset-2 hover:text-stone-900 hover:underline">
              Discord
            </a>
          )}
          <a href={X_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-stone-600 underline-offset-2 hover:text-stone-900 hover:underline">
            X
          </a>
        </p>
      </footer>
    </div>
  )
}
