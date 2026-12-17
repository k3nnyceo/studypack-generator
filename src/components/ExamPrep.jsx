import { ArrowLeft, Check, Clock, MessageCircle, PenLine, Target, Timer, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { BANK_SIZE, buildDrill, buildMock, DRILL_TOPICS, EXAMS, FULL, lengthsFor, LENGTHS, markMock, markSeen, mockMessage, parentReport, questionsFor, readPrep, savePrep, startSubjects, SUBJECTS, toggleSubject, topicsOf } from '../lib/examPrep.js'
import { doneBy, useNow } from '../lib/feel.js'
import { examPrepUrl } from '../lib/mockLinks.js'
import { whatsappShareUrl } from '../lib/shareLinks.js'
import { theoryItems, WAEC_THEORY } from '../lib/waecTheory.js'
import ConfirmSheet from './ConfirmSheet.jsx'
import { ExamResults, ExamRunning } from './ExamMode.jsx'
import ShareMenu from './ShareMenu.jsx'
import Theory from './Theory.jsx'
import { buttonClasses } from './buttonStyles.js'
import { Button, Eyebrow } from './ui.jsx'

let linkUsed = false // a shared link's exam is chosen once, not on every visit to the screen

// Exam prep: timed mocks for JAMB, WAEC and Post-UTME (src/lib/examPrep.js),
// free and without signing in. A mock being sat is saved on the device as it
// goes, so a reload or a phone that closes the tab doesn't lose it; the clock
// keeps running, like the real thing. `linkedExam`: the exam in a shared link.
// `neo` (as for Theory.jsx) lets Neo mark WAEC theory answers.
export default function ExamPrep({ onStudied, inviteCode, linkedExam, neo = null }) {
  const [saved] = useState(() => {
    if (linkedExam && !linkUsed) savePrep({ exam: linkedExam })
    linkUsed = true
    return readPrep()
  })
  const [mock, setMock] = useState(saved.running)
  const [last, setLast] = useState(saved.last)
  const [quitting, setQuitting] = useState(false)
  const [writing, setWriting] = useState(false) // WAEC theory practice open
  const submitted = Boolean(mock?.submittedAt)

  useEffect(() => {
    savePrep({ running: submitted ? null : mock })
  }, [mock, submitted])

  // Starts a mock or a drill, noting its questions so the next one brings new ones.
  function begin(next) {
    savePrep({ seen: markSeen(readPrep().seen, next.deck) })
    setMock(next)
  }

  // Opening a mock or its results starts at the top of it.
  const stage = !mock ? (writing ? 'theory' : 'setup') : submitted ? 'results' : 'running'
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [stage])

  const result = useMemo(() => (submitted ? markMock(mock) : null), [submitted, mock])

  if (stage === 'theory') {
    return <TheoryPractice onBack={() => setWriting(false)} onStudied={onStudied} neo={neo} />
  }

  if (stage === 'running') {
    return (
      <div className="space-y-4">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <h1 className="text-lg font-bold tracking-tight text-stone-900">{mock.drill ? 'Topic practice' : `${mock.full ? 'Full ' : ''}${EXAMS[mock.exam].name} practice mock`}</h1>
          <Button variant="ghost" size="sm" icon={X} onClick={() => setQuitting(true)}>
            Quit
          </Button>
        </div>
        <ExamRunning exam={mock} setExam={setMock} tabs />
        {quitting && (
          <ConfirmSheet
            title={mock.drill ? 'Quit this practice?' : 'Quit this mock?'}
            body="Your answers so far will be lost. To see a score instead, tap Submit."
            confirmLabel="Quit"
            cancelLabel="Keep going"
            onConfirm={() => {
              setQuitting(false)
              setMock(null)
            }}
            onClose={() => setQuitting(false)}
          />
        )}
      </div>
    )
  }

  if (stage === 'results') {
    return (
      <ExamResults
        exam={mock}
        modules={mock.subjects.map((s) => SUBJECTS[s])}
        onRestart={() => setMock(null)}
        onExit={null}
        onShown={onStudied}
        onResults={() => {
          if (mock.drill) return // practice, not a score to keep
          const next = [{ exam: mock.exam, full: mock.full, headline: result.headline, at: mock.submittedAt }, ...last].slice(0, 10)
          setLast(next)
          savePrep({ last: next })
        }}
        headline={result.headline}
        restartLabel="New mock"
        note={mock.drill ? 'Topic practice. It isn’t added to your last mocks.' : 'A practice score on StudyPack’s own questions. It shows you what to work on; it doesn’t predict your real result.'}
      >
        {result.weak.length > 0 && (
          <div className="mx-auto mt-6 max-w-md rounded-2xl bg-brand-50 p-4 text-left ring-1 ring-brand-100">
            <p className="flex items-center gap-2 text-sm font-semibold text-brand-900">
              <Target className="size-4" aria-hidden /> Work on these next
            </p>
            <ul className="mt-2 space-y-1.5 text-sm">
              {result.weak.slice(0, DRILL_TOPICS).map((w) => (
                <li key={`${w.subject} ${w.topic}`} className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 text-stone-800">
                    {w.topic} <span className="text-stone-500">· {w.subject}</span>
                  </span>
                  <span className="shrink-0 font-medium text-stone-600">{w.missed} missed</span>
                </li>
              ))}
            </ul>
            <Button variant="primary" icon={Target} onClick={() => begin(buildDrill({ exam: mock.exam, weak: result.weak, seen: readPrep().seen }))} className="mt-4 w-full">
              Practise these topics
            </Button>
          </div>
        )}
        {!mock.drill && (
          <div className="mt-6 space-y-3">
            <a
              href={whatsappShareUrl(parentReport({ exam: mock.exam, full: mock.full, ...result }), examPrepUrl({ exam: mock.exam, ref: 'parent-mock' }))}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClasses({ variant: 'secondary', size: 'md', className: 'w-full max-w-md' })}
            >
              <MessageCircle className="size-4" strokeWidth={2.25} aria-hidden />
              Send result to a parent
            </a>
            <ShareMenu className="justify-center" text={mockMessage({ exam: mock.exam, full: mock.full, ...result })} url={examPrepUrl({ exam: mock.exam, ref: inviteCode ?? 'share-mock' })} />
          </div>
        )}
      </ExamResults>
    )
  }

  return <Setup last={last} onStart={begin} onTheory={() => setWriting(true)} />
}

const THEORY_SUBJECTS = Object.keys(WAEC_THEORY)
const THEORY_COUNT = THEORY_SUBJECTS.reduce((n, s) => n + WAEC_THEORY[s].length, 0)

// WAEC Paper 2: written questions with model answers and marking points, by
// subject. Neo marks an answer, or the student ticks the points they made.
function TheoryPractice({ onBack, onStudied, neo }) {
  const items = useMemo(() => theoryItems(SUBJECTS), [])
  return (
    <div className="space-y-5">
      <div className="mx-auto max-w-3xl">
        <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={onBack} className="-ml-2">
          Exam prep
        </Button>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-stone-900">WAEC theory practice</h1>
        <p className="mt-1 text-stone-600">
          {neo ? 'Write your answer as you would in Paper 2, then let Neo mark it against what an examiner looks for.' : 'Write your answer as you would in Paper 2, then check it against the model answer.'}
        </p>
      </div>
      <Theory items={items} modules={THEORY_SUBJECTS.map((s) => SUBJECTS[s])} allLabel="All subjects" onStudied={onStudied} neo={neo} />
      <p className="mx-auto max-w-3xl text-sm text-stone-500">StudyPack wrote these questions on common syllabus topics. They aren’t real past questions.</p>
    </div>
  )
}

// Every question by subject and topic: tap a topic to practise up to ten.
function QuestionBank({ exam, seen, onStart }) {
  const [subject, setSubject] = useState('english')
  return (
    <section className="card p-5 sm:p-8" aria-labelledby="question-bank">
      <h2 id="question-bank" className="text-lg font-bold text-stone-900">
        Question bank
      </h2>
      <p className="mt-1 text-sm text-stone-600">{BANK_SIZE} questions with explained answers. Pick a subject, then tap a topic to practise up to 10.</p>
      <label className="mt-4 block text-sm font-semibold text-stone-800">
        Subject
        <select
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="mt-2 block h-11 w-full rounded-xl bg-white px-3 text-base font-medium text-stone-800 ring-1 ring-stone-200"
        >
          {Object.entries(SUBJECTS).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {topicsOf(subject).map(({ topic, count }) => (
          <li key={topic}>
            <button
              type="button"
              onClick={() => onStart(buildDrill({ exam, weak: [{ subject: SUBJECTS[subject], topic }], seen }))}
              className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl bg-white px-3 py-2 text-left text-sm font-medium text-stone-700 ring-1 ring-stone-200 transition hover:bg-stone-50"
            >
              {topic}
              <span className="shrink-0 font-normal text-stone-500 tabular-nums">{count}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Setup({ last, onStart, onTheory }) {
  const [saved] = useState(readPrep) // read again each time, for the latest picks
  const [exam, setExam] = useState(saved.exam)
  const [picked, setPicked] = useState(() => startSubjects(saved.exam, saved.picks))
  const [perSubject, setPerSubject] = useState(LENGTHS[0])
  const now = useNow()
  const { about, fixed, min, max, pace } = EXAMS[exam]

  const count = picked.reduce((n, s) => n + questionsFor(exam, s, perSubject), 0)
  const seconds = count * pace
  const short = min - picked.length
  const full = max > 1 && picked.length >= max

  function choose(next) {
    setExam(next)
    setPicked((p) => startSubjects(next, p))
    if (!lengthsFor(next).includes(perSubject)) setPerSubject(LENGTHS[0])
  }

  function start() {
    savePrep({ exam, picks: picked })
    onStart(buildMock({ exam, subjects: picked, perSubject, seen: saved.seen }))
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Eyebrow>Exam prep</Eyebrow>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-stone-900">Practise for JAMB, WAEC and Post-UTME</h1>
        <p className="mt-2 text-stone-600">Sit a timed mock, see your score, then learn from every answer. Free, no sign-up.</p>
      </div>

      <section className="card space-y-6 p-5 sm:p-8">
        <div>
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-stone-100 p-1" role="group" aria-label="Exam">
            {Object.entries(EXAMS).map(([id, e]) => (
              <button
                key={id}
                type="button"
                aria-pressed={exam === id}
                onClick={() => choose(id)}
                className={`h-11 rounded-lg px-1 text-sm font-semibold whitespace-nowrap transition ${exam === id ? 'bg-brand-600 text-white shadow-card' : 'text-stone-600 hover:text-stone-900'}`}
              >
                {e.name}
              </button>
            ))}
          </div>
          <p className="mt-3 text-sm text-stone-600">{about}</p>
        </div>

        <div>
          <p className="mb-2 text-sm font-semibold text-stone-800">
            {max === 1 ? 'Pick a subject' : fixed.length ? `Pick ${max - fixed.length} more subjects` : `Pick up to ${max} subjects`}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(SUBJECTS).map(([id, name]) => {
              const on = picked.includes(id)
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={on}
                  disabled={fixed.includes(id) || (full && !on)}
                  onClick={() => setPicked((p) => toggleSubject(exam, p, id))}
                  className={`flex min-h-11 items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium ring-1 transition ${
                    on ? 'bg-brand-50 text-brand-800 ring-brand-300' : 'bg-white text-stone-700 ring-stone-200 hover:bg-stone-50 disabled:opacity-40'
                  }`}
                >
                  {name}
                  {on && <Check className="size-4 shrink-0 text-brand-600" strokeWidth={2.5} aria-hidden />}
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <p className="mb-2 text-sm font-semibold text-stone-800">{max === 1 ? 'Questions' : 'Questions per subject'}</p>
          <div className="grid grid-cols-2 gap-2">
            {lengthsFor(exam).map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={perSubject === n}
                onClick={() => setPerSubject(n)}
                className={`h-11 rounded-xl text-sm font-medium ring-1 transition ${n === FULL ? 'col-span-2' : ''} ${perSubject === n ? 'bg-brand-50 text-brand-800 ring-brand-300' : 'bg-white text-stone-700 ring-stone-200 hover:bg-stone-50'}`}
              >
                {n === FULL ? 'Full exam: 180 questions, 2 hours' : `${n} questions`}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4 border-t border-stone-100 pt-5">
          <p className="flex items-start gap-2 text-stone-700" role="status">
            <Clock className="mt-1 size-4 shrink-0 text-brand-600" aria-hidden />
            {short > 0 ? (
              <span>
                Pick {short} more subject{short === 1 ? '' : 's'} to start.
              </span>
            ) : (
              <span>
                <span className="font-semibold">{count} questions</span> in <span className="font-semibold">{minutes(seconds)}</span>
                <span className="block text-sm text-stone-500">Start now and you’re done by {doneBy(seconds * 1000, now)}</span>
                {perSubject === FULL && <span className="block text-sm text-stone-500">Your answers are saved as you go, but the clock keeps running if you leave.</span>}
              </span>
            )}
          </p>
          <Button variant="primary" size="lg" icon={Timer} onClick={start} disabled={short > 0} className="w-full">
            Start mock
          </Button>
        </div>
      </section>

      {exam === 'waec' && (
        <section className="card p-5 sm:p-8" aria-labelledby="waec-theory">
          <h2 id="waec-theory" className="text-lg font-bold text-stone-900">
            Theory (Paper 2)
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            {THEORY_COUNT} written questions in {THEORY_SUBJECTS.map((s) => SUBJECTS[s]).join(', ')}. Write your answer, then get it marked against what an examiner looks for.
          </p>
          <Button
            variant="secondary"
            icon={PenLine}
            onClick={() => {
              savePrep({ exam, picks: picked }) // so coming back opens WAEC again
              onTheory()
            }}
            className="mt-4 w-full"
          >
            Practise theory questions
          </Button>
        </section>
      )}

      <QuestionBank exam={exam} seen={saved.seen} onStart={onStart} />

      {last.length > 0 && (
        <section className="card p-5" aria-labelledby="last-mocks">
          <h2 id="last-mocks" className="text-sm font-semibold text-stone-800">
            Your last mocks
          </h2>
          <ul className="mt-2 divide-y divide-stone-100 text-sm">
            {last.slice(0, 5).map((l) => (
              <li key={l.at} className="flex items-center justify-between gap-3 py-2">
                <span className="text-stone-600">
                  {EXAMS[l.exam].name}
                  {l.full ? ' (full)' : ''} · {new Date(l.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' })}
                </span>
                <span className="font-semibold text-stone-900 tabular-nums">{l.headline}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-sm text-stone-500">
        StudyPack wrote these questions on common syllabus topics. They aren’t real past questions, and StudyPack isn’t connected to JAMB, WAEC or any university.
      </p>
    </div>
  )
}

const minutes = (seconds) => (seconds % 60 ? `${Math.floor(seconds / 60)} min ${seconds % 60} sec` : `${seconds / 60} min`)
