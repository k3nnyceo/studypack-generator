import { BookOpen, CalendarClock, Check, ChevronDown, ChevronRight, Download, MessagesSquare, NotebookPen, Play, Search, X } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { DISCORD_URL, X_URL } from '../config.js'
import { browseBank, findPapers } from '../lib/paperBank.js'
import { countdownText, examCards, examDate } from '../lib/examPlan.js'
import { useWeakTopics } from '../lib/useWeakTopics.js'
import { eveFocus } from '../lib/weakTopics.js'
import { buildFlashcards } from '../lib/flashcards.js'
import { courseCode, coverColors, withoutCode, defaultLevel, firstName, greeting, hide, levelsIn, papersAt, readHidden } from '../lib/homeFeed.js'
import { readSolved } from '../lib/pastQuestions.js'
import { readLast, resumeItem } from '../lib/resume.js'
import { WithInstall } from './InstallApp.jsx'

// The top of the signed-in home screen: a greeting in Lagos time.
export function HomeGreeting({ user, className = '' }) {
  const name = firstName(user)
  return (
    <div className={className}>
      <h1 className="text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl">
        {greeting()}
        {name ? `, ${name}` : ''}
      </h1>
      <p className="mt-1 text-stone-500">What are we studying today?</p>
    </div>
  )
}

// Rows of things to open: the student's packs, practice papers for their
// level, courses students are asking for, and small cards they can close.
export default function HomeFeed({ entries, online, onOpenPack, onViewLibrary, onOpenPaper, onOpenBank }) {
  const [bank, setBank] = useState(null) // { papers, wanted }
  const [level, setLevel] = useState(null)
  const [hidden, setHidden] = useState(readHidden)

  useEffect(() => {
    if (!online) return
    let live = true
    browseBank()
      .then((data) => live && setBank(data))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [online])

  const practice = useMemo(() => (bank?.papers ?? []).filter((p) => p.practice), [bank])
  const levels = useMemo(() => levelsIn(practice), [practice])
  const shownLevel = level ?? defaultLevel(entries, practice)
  const papers = papersAt(practice, shownLevel)
  const close = (id) => setHidden(hide(id))

  return (
    <div className="space-y-8">
      {entries.length > 0 && (
        <Shelf title="Continue studying" onSeeAll={onViewLibrary} seeAllLabel={entries.length > 6 ? `See all ${entries.length}` : 'Library'}>
          {entries.slice(0, 10).map((entry) => (
            <Tile
              key={entry.id}
              course={courseCode(entry.course, entry.topic, entry.title)}
              title={withoutCode(entry.topic)}
              meta={`${entry.guide.modules.length} module${entry.guide.modules.length === 1 ? '' : 's'} · ${buildFlashcards(entry.guide).length} cards`}
              onOpen={() => onOpenPack(entry)}
            />
          ))}
        </Shelf>
      )}

      {papers.length > 0 && (
        <Shelf
          title={
            <>
              Practice papers for{' '}
              {levels.length > 1 ? (
                <LevelMenu levels={levels} value={shownLevel} onChange={setLevel} />
              ) : (
                <span className="text-brand-700">{shownLevel} level</span>
              )}
            </>
          }
          onSeeAll={onOpenBank}
          seeAllLabel="Paper bank"
        >
          {papers.map((p) => (
            <Tile key={p.id} course={p.course} title="Practice questions" meta={`${p.count} question${p.count === 1 ? '' : 's'} · worked answers`} badge="Practice" onOpen={() => onOpenPaper(p.id)} />
          ))}
        </Shelf>
      )}

      {bank?.wanted?.length > 0 && (
        <section aria-labelledby="home-wanted" className="space-y-3">
          <div className="flex items-end justify-between gap-3">
            <h2 id="home-wanted" className="text-lg font-extrabold tracking-tight text-stone-900">
              Students are asking for
            </h2>
            <SeeAll onClick={onOpenBank} label="Paper bank" />
          </div>
          <p className="-mt-2 text-sm text-stone-500">Written one of these? Solve it and share it to the bank.</p>
          <div className="flex flex-wrap gap-2">
            {bank.wanted.slice(0, 6).map(({ course, count }) => (
              <button
                key={course}
                type="button"
                onClick={onOpenBank}
                className="rounded-full bg-amber-50 px-3 py-1.5 text-sm font-semibold text-amber-900 ring-1 ring-amber-200 transition hover:bg-amber-100"
              >
                {course} <span className="font-normal text-amber-700">· {count} asked</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <WithInstall>{(install) => <Actions install={install} hidden={hidden} onClose={close} />}</WithInstall>
    </div>
  )
}

// "Exams coming up": the soonest three, counted down, each with a past paper
// for that course from the bank and the student's pack for it. With no exam
// dates yet, a card (which can be closed) asks for them. `exams` are
// upcomingExams() from src/lib/examPlan.js.
export function HomeExams({ exams, entries, online, onOpenPack, onOpenPaper, onOpenBank, onPlan, onPractiseTopic, className = '' }) {
  const [papersByCourse, setPapersByCourse] = useState({})
  const [hidden, setHidden] = useState(readHidden)
  const cards = examCards({ exams, entries, papersByCourse })
  const codes = cards.map((c) => c.code).join('|')

  useEffect(() => {
    if (!online || !codes) return
    let live = true
    for (const code of codes.split('|')) {
      findPapers(code)
        .then((data) => live && setPapersByCourse((all) => ({ ...all, [code]: (data?.papers ?? []).filter((p) => p.count > 0) })))
        .catch(() => {})
    }
    return () => {
      live = false
    }
  }, [online, codes])

  if (!cards.length) {
    if (hidden.includes('exam-dates')) return null
    return (
      <div className={`card flex items-center gap-3 p-3 ${className}`}>
        <button type="button" onClick={onPlan} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <CalendarClock className="size-5" aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block font-semibold text-stone-900">Got exams coming up?</span>
            <span className="block text-sm text-stone-500">Add the dates for a countdown and a daily plan</span>
          </span>
        </button>
        <button type="button" onClick={() => setHidden(hide('exam-dates'))} className="rounded-full p-2 text-stone-400 transition hover:bg-stone-100 hover:text-stone-600">
          <X className="size-4" aria-hidden />
          <span className="sr-only">Close</span>
        </button>
      </div>
    )
  }

  const eve = cards[0]?.daysLeft <= 1 ? cards[0] : null
  return (
    <section aria-labelledby="home-exams" className={`space-y-3 ${className}`}>
      {eve && <ExamEve exam={eve} entries={entries} online={online} onOpenPack={onOpenPack} onOpenPaper={onOpenPaper} onPractiseTopic={onPractiseTopic} />}
      <div className="flex items-end justify-between gap-3">
        <h2 id="home-exams" className="text-lg font-extrabold tracking-tight text-stone-900">
          Exams coming up
        </h2>
        <SeeAll onClick={onPlan} label="Your plan" />
      </div>
      <ul className="space-y-3">
        {cards.map((exam) => {
          const [from, to] = coverColors(exam.code)
          const soon = exam.daysLeft <= 3
          const big = exam.daysLeft <= 1 ? countdownText(exam.daysLeft) : exam.daysLeft
          const name = exam.course.replace(/^\s*[A-Za-z]{2,4}\s?\d{3}[A-Za-z]?\s*[—–:-]?\s*/, '').trim()
          return (
            <li key={exam.id} className="card p-3">
              <div className="flex items-center gap-3">
                <span
                  className="flex size-14 shrink-0 items-end overflow-hidden rounded-xl p-2 text-sm leading-none font-extrabold text-white"
                  style={{ backgroundImage: `linear-gradient(135deg, ${from}, ${to})` }}
                  aria-hidden
                >
                  {exam.code}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold text-stone-900">{name || exam.code}</span>
                  <span className="block text-sm text-stone-500">Exam on {examDate(exam.date)}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className={`block leading-none font-extrabold tracking-tight ${soon ? 'text-rose-600' : 'text-brand-700'} ${typeof big === 'number' ? 'text-3xl' : 'text-lg'}`}>
                    {big}
                  </span>
                  {typeof big === 'number' && <span className="mt-1 block text-xs text-stone-500">days left</span>}
                </span>
              </div>
              <div className={`mt-3 grid gap-2 ${exam.pack ? 'grid-cols-2' : 'grid-cols-1'}`}>
                {exam.paper ? (
                  <ExamAction icon={NotebookPen} onClick={() => onOpenPaper(exam.paper.id)}>
                    Practise a paper
                  </ExamAction>
                ) : (
                  <ExamAction icon={Search} onClick={onOpenBank}>
                    Find past questions
                  </ExamAction>
                )}
                {exam.pack && (
                  <ExamAction icon={BookOpen} onClick={() => onOpenPack(exam.pack)}>
                    Open your pack
                  </ExamAction>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

// The day before an exam (or on the day): a big card at the top of home with
// that course's weak topics and one button for the most useful thing to do.
function ExamEve({ exam, entries, online, onOpenPack, onOpenPaper, onPractiseTopic }) {
  const topics = useWeakTopics({ entries, online })
  const { weak, action, label } = eveFocus(exam, topics)
  const [from, to] = coverColors(exam.code)
  function go() {
    if (action.kind === 'quiz') onPractiseTopic(action.topic.entry, action.topic.moduleIndex)
    else if (action.kind === 'paper') onOpenPaper(action.id)
    else onOpenPack(action.entry)
  }
  return (
    <div className="relative overflow-hidden rounded-3xl p-5 text-white shadow-card" style={{ backgroundImage: `linear-gradient(135deg, ${from}, ${to})` }}>
      <span className="absolute -top-10 -right-10 size-40 rounded-full bg-white/10" aria-hidden />
      <p className="relative text-sm font-semibold text-white/85">Exam {exam.daysLeft === 0 ? 'today' : 'tomorrow'} · {examDate(exam.date)}</p>
      <p className="relative mt-1 text-2xl font-extrabold tracking-tight">
        {exam.code} is {exam.daysLeft === 0 ? 'today' : 'tomorrow'}
      </p>
      {weak.length > 0 ? (
        <>
          <p className="relative mt-3 text-sm text-white/90">Go over your weak spots first:</p>
          <ul className="relative mt-2 flex flex-wrap gap-2">
            {weak.map((t) => (
              <li key={t.id} className="max-w-full truncate rounded-full bg-black/20 px-3 py-1 text-sm font-semibold">
                {t.topic}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="relative mt-3 text-sm text-white/90">One last practice run, then get some sleep. Good luck!</p>
      )}
      {action && (
        <button
          type="button"
          onClick={go}
          className="relative mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-white px-5 text-base font-bold text-stone-900 shadow-sm transition hover:bg-white/90"
        >
          <Play className="size-4" fill="currentColor" aria-hidden />
          <span className="truncate">{label}</span>
        </button>
      )}
    </div>
  )
}

function ExamAction({ icon: Icon, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-stone-100 px-3 text-sm font-semibold text-stone-800 transition hover:bg-brand-50 hover:text-brand-700"
    >
      <Icon className="size-4" aria-hidden />
      {children}
    </button>
  )
}

// The last pack or paper the student had open, one tap from where they stopped.
// Shown just under the greeting.
export function HomePickUp({ entries, onOpenPack, onOpenPaper, className = '' }) {
  const [item, setItem] = useState(() => resumeItem(readLast(), { entries, ownPapers: readSolved() }))
  // Progress synced from another device (src/lib/progressSync.js) arrives as a storage event.
  const entriesRef = useRef(entries)
  useEffect(() => {
    entriesRef.current = entries
  }, [entries])
  useEffect(() => {
    const onStorage = (e) =>
      (e.key === 'studypack.resume.v1' || e.key === 'studypack.paper-progress.v1') && setItem(resumeItem(readLast(), { entries: entriesRef.current, ownPapers: readSolved() }))
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])
  if (!item) return null
  const pack = item.kind === 'pack'
  const course = pack ? courseCode(item.entry.course, item.entry.topic, item.entry.title) : courseCode(item.course, item.title)
  const bare = pack ? withoutCode(item.entry.topic) : String(item.title ?? '').replace(/^\s*[A-Z]{2,4}\s?\d{3}\s+/i, '')
  const title = bare ? bare[0].toUpperCase() + bare.slice(1) : pack ? item.entry.title : item.title
  const [from, to] = coverColors(pack ? item.entry.course || item.entry.topic || '' : item.course || item.title || '')
  const checkedText = `${item.done} of ${item.total} ${item.practice ? 'answers' : 'solutions'} checked`
  const detail = pack
    ? item.where
    : item.done >= item.total && item.missed
      ? `Redo the ${item.missed === 1 ? 'one' : item.missed} you missed`
      : item.done
        ? [checkedText, item.missed && `${item.missed} missed`].filter(Boolean).join(' · ')
        : `${item.total} questions · not started`
  const open = () => (pack ? onOpenPack(item.entry, item.view) : onOpenPaper(item.source === 'own' ? `own:${item.id}` : item.id))

  return (
    <section aria-labelledby="home-pickup" className={className}>
      <h2 id="home-pickup" className="mb-3 text-lg font-bold tracking-tight text-stone-900">
        Pick up where you left off
      </h2>
      <button type="button" onClick={open} className="card group flex w-full items-center gap-3 p-3 text-left transition hover:ring-brand-300">
        <span
          className="flex size-16 shrink-0 items-end overflow-hidden rounded-xl p-2 text-sm leading-none font-extrabold text-white"
          style={{ backgroundImage: `linear-gradient(135deg, ${from}, ${to})` }}
          aria-hidden
        >
          {course || (pack ? 'Pack' : 'Paper')}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold text-stone-900">{title}</span>
          <span className="mt-0.5 block truncate text-sm text-stone-500">{detail}</span>
          {!pack && item.total > 0 && (
            <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-stone-100">
              <span className="block h-full rounded-full bg-brand-500" style={{ width: `${(item.done / item.total) * 100}%` }} />
            </span>
          )}
        </span>
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white shadow-sm transition group-hover:bg-brand-700">
          <Play className="size-5 translate-x-px" fill="currentColor" aria-hidden />
          <span className="sr-only">Continue</span>
        </span>
      </button>
    </section>
  )
}

// "100 level ▾": a small menu in the app's style (not the browser's own list).
function LevelMenu({ levels, value, onChange }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const listId = useId()

  useEffect(() => {
    if (!open) return
    const away = (e) => !ref.current?.contains(e.target) && setOpen(false)
    const key = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', key)
    }
  }, [open])

  return (
    <span ref={ref} className="relative inline-block">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={`Level: ${value} level. Change`}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-1 border-b-2 border-brand-500 font-extrabold text-brand-700 transition hover:border-brand-600 hover:text-brand-600"
      >
        {value} level
        <ChevronDown className={`size-4 transition ${open ? 'rotate-180' : ''}`} strokeWidth={2.75} aria-hidden />
      </button>
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Level"
          className="animate-page-in absolute top-full left-0 z-30 mt-2 min-w-40 rounded-2xl bg-white p-1.5 text-base font-semibold tracking-normal shadow-elevated ring-1 ring-stone-200"
        >
          {levels.map((l) => (
            <li key={l} role="option" aria-selected={l === value}>
              <button
                type="button"
                onClick={() => {
                  onChange(l)
                  setOpen(false)
                }}
                className={`flex w-full items-center justify-between gap-4 rounded-xl px-3 py-2 text-left transition ${
                  l === value ? 'bg-brand-50 text-brand-700' : 'text-stone-700 hover:bg-stone-100'
                }`}
              >
                {l} level
                {l === value && <Check className="size-4" strokeWidth={2.75} aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </span>
  )
}

// A titled row that scrolls sideways on a phone.
function Shelf({ title, onSeeAll, seeAllLabel, children }) {
  return (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <h2 className="text-lg font-extrabold tracking-tight text-stone-900">{title}</h2>
        {onSeeAll && <SeeAll onClick={onSeeAll} label={seeAllLabel} />}
      </div>
      <ul className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:scroll-px-0 sm:px-0">
        {children}
      </ul>
    </section>
  )
}

function SeeAll({ onClick, label }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex shrink-0 items-center gap-0.5 text-sm font-semibold text-brand-600 transition hover:text-brand-800">
      {label}
      <ChevronRight className="size-4" aria-hidden />
    </button>
  )
}

// A cover in the subject's colour with the course code, then the title.
function Tile({ course, title, meta, badge, onOpen }) {
  const [from, to] = coverColors(course || title)
  return (
    <li className="w-36 shrink-0 snap-start sm:w-40">
      <button type="button" onClick={onOpen} className="group block w-full text-left">
        {/* Lit from the top left, with a glow in its own colour, and a sheen that sweeps across on hover. */}
        <span
          className="relative flex aspect-[10/11] flex-col justify-end overflow-hidden rounded-2xl p-3 text-white ring-1 ring-white/15 ring-inset transition duration-300 group-hover:-translate-y-1 group-hover:scale-[1.02] group-active:scale-[0.98]"
          style={{
            backgroundImage: `radial-gradient(120% 85% at 0% 0%, rgb(255 255 255 / 0.3), transparent 55%), linear-gradient(150deg, color-mix(in srgb, ${from} 80%, white), ${from} 40%, ${to})`,
            boxShadow: `0 12px 24px -12px ${to}, 0 2px 6px -2px rgb(0 0 0 / 0.2)`,
          }}
        >
          <span className="absolute -top-8 -right-8 size-28 rounded-full bg-white/15 transition duration-500 group-hover:scale-110" aria-hidden />
          <span className="absolute top-12 -right-2 size-12 rounded-full bg-white/15" aria-hidden />
          <span className="absolute -bottom-10 -left-6 size-24 rounded-full bg-black/10" aria-hidden />
          <span
            className="absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent opacity-0 transition-all duration-700 group-hover:left-[120%] group-hover:opacity-100"
            aria-hidden
          />
          {badge && (
            <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-semibold ring-1 ring-white/25 backdrop-blur-sm">
              <NotebookPen className="size-3" aria-hidden />
              {badge}
            </span>
          )}
          <span className="relative text-2xl leading-none font-extrabold tracking-tight [text-shadow:0_1px_8px_rgb(0_0_0/0.18)]">{course || 'Pack'}</span>
        </span>
        <span className="mt-2 line-clamp-2 block text-sm leading-snug font-semibold text-stone-900 group-hover:text-brand-700">{title}</span>
        <span className="mt-0.5 block truncate text-xs text-stone-500">{meta}</span>
      </button>
    </li>
  )
}

// Thin cards with a close button: install the app, follow on X, the Discord.
function Actions({ install, hidden, onClose }) {
  const items = [
    install.mode !== 'installed' && install.mode !== 'none' && { id: 'install', icon: Download, label: 'Install the app', sub: 'Opens from your home screen, works offline', onClick: install.start },
    { id: 'follow-x', icon: XLogo, label: 'Follow @studypackhq on X', sub: 'Study tips and new features first', href: X_URL },
    DISCORD_URL && { id: 'discord', icon: MessagesSquare, label: 'Join the Discord', sub: 'Ask other students, get help fast', href: DISCORD_URL },
  ].filter((a) => a && !hidden.includes(a.id))
  if (!items.length) return install.help
  return (
    <section aria-label="More from StudyPack" className="space-y-2">
      {items.map((a) => {
        const inner = (
          <>
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <a.icon className="size-4.5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-stone-900">{a.label}</span>
              <span className="block truncate text-xs text-stone-500">{a.sub}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-stone-400" aria-hidden />
          </>
        )
        const row = 'flex min-w-0 flex-1 items-center gap-3 p-3 text-left'
        return (
          <div key={a.id} className="card flex items-center pr-1">
            {a.href ? (
              <a href={a.href} target="_blank" rel="noopener noreferrer" className={row}>
                {inner}
              </a>
            ) : (
              <button type="button" onClick={a.onClick} className={row}>
                {inner}
              </button>
            )}
            <button
              type="button"
              onClick={() => onClose(a.id)}
              aria-label={`Hide “${a.label}”`}
              className="flex size-9 shrink-0 items-center justify-center rounded-full text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        )
      })}
      {install.help}
    </section>
  )
}

function XLogo(props) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  )
}
