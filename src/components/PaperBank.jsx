import { BellRing, Bookmark, BookmarkCheck, Check, Flag, Library, Loader2, NotebookPen, Search, Share2, Users } from 'lucide-react'
import { useEffect, useId, useMemo, useState } from 'react'
import { askedBefore, askedCourses, askForPaper, browseBank, cleanCourse, cleanYear, findPapers, forgetAsked, paperUrl, rememberAsked, rememberUniversity, REPORT_REASONS, reportPaper, savedUniversity, sharePaper, UNIVERSITIES } from '../lib/paperBank.js'
import ShareMenu from './ShareMenu.jsx'
import SignIn from './SignIn.jsx'
import { Button, SkeletonRows } from './ui.jsx'

const sharedDate = new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' })

// The past-paper bank on the Past questions screen: find solved papers for a
// course (src/lib/paperBank.js). Anyone can browse; opening one calls onOpen(id).
export function BankSearch({ online, signedIn, onOpen }) {
  const [overview, setOverview] = useState(null) // { papers, courses, universities }
  const [query, setQuery] = useState('')
  const [university, setUniversity] = useState('')
  const [found, setFound] = useState(null) // { course, papers, asked }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!online) return
    let live = true
    browseBank()
      .then((data) => live && setOverview(data))
      .catch((err) => live && setError(err.message))
    return () => {
      live = false
    }
  }, [online])

  async function search(course, uni = university) {
    const code = cleanCourse(course)
    if (code.length < 3) return
    setQuery(code)
    setBusy(true)
    setError('')
    try {
      const { papers, asked } = await findPapers(code, uni)
      setFound({ course: code, papers, asked: asked ?? 0 })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const papers = found ? found.papers : (overview?.papers ?? []).slice(0, 8)
  // Courses this student asked for that now have papers.
  const [askedList, setAskedList] = useState(askedCourses)
  const arrived = useMemo(() => {
    const have = new Set((overview?.courses ?? []).filter((c) => c.real ?? c.count).map((c) => c.course))
    return askedList.filter((c) => have.has(c))
  }, [overview, askedList])
  const universities = overview?.universities ?? []

  return (
    <section aria-labelledby="bank-heading" className="space-y-4">
      <div>
        <h2 id="bank-heading" className="flex items-center gap-2 text-lg font-bold text-stone-900">
          <Library className="size-5 text-brand-600" aria-hidden />
          Past-paper bank
        </h2>
        <p className="mt-1 text-sm text-stone-600">Past papers students have solved with Neo and shared, plus practice papers for first-year courses. Search your course code.</p>
      </div>
      <form
        className="card flex flex-col gap-2 p-3 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault()
          search(query)
        }}
      >
        <label className="sr-only" htmlFor="bank-course">
          Course code
        </label>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" aria-hidden />
          <input
            id="bank-course"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Course code, e.g. EEE 207"
            autoComplete="off"
            className="h-11 w-full rounded-xl bg-stone-50 pr-3 pl-9 text-[15px] text-stone-900 ring-1 ring-stone-200 outline-none focus:ring-2 focus:ring-brand-400"
          />
        </div>
        {universities.length > 1 && (
          <select
            aria-label="University"
            value={university}
            onChange={(e) => {
              setUniversity(e.target.value)
              if (found) search(found.course, e.target.value)
            }}
            className="h-11 min-w-0 rounded-xl bg-stone-50 px-3 text-sm text-stone-700 ring-1 ring-stone-200 sm:max-w-56"
          >
            <option value="">All universities</option>
            {universities.map((u) => (
              <option key={u}>{u}</option>
            ))}
          </select>
        )}
        <Button type="submit" variant="primary" icon={busy ? Loader2 : Search} disabled={!online || busy || cleanCourse(query).length < 3}>
          Find papers
        </Button>
      </form>
      {!online && <p className="text-sm text-amber-700">You’re offline. Connect to search the bank.</p>}
      {error && (
        <p className="text-sm text-amber-800" role="alert">
          {error}
        </p>
      )}

      {!found && arrived.length > 0 && (
        <div className="space-y-2 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900 ring-1 ring-emerald-200" role="status">
          <p className="font-semibold">A paper you asked for is here</p>
          <div className="flex flex-wrap gap-2">
            {arrived.map((course) => (
              <Button
                key={course}
                size="sm"
                variant="primary"
                onClick={() => {
                  forgetAsked(course)
                  setAskedList(askedCourses())
                  search(course)
                }}
              >
                See {course}
              </Button>
            ))}
          </div>
        </div>
      )}
      {!found && overview?.courses?.length > 0 && (
        <div className="flex flex-wrap gap-2" aria-label="Courses in the bank">
          {overview.courses.slice(0, 12).map(({ course, count }) => (
            <button
              key={course}
              type="button"
              onClick={() => search(course)}
              className="rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-stone-700 ring-1 ring-stone-200 transition hover:bg-brand-50 hover:text-brand-700 hover:ring-brand-200"
            >
              {course} <span className="font-normal text-stone-400">· {count}</span>
            </button>
          ))}
        </div>
      )}

      {found && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-stone-700" role="status">
            {foundLine(found, university)}
          </p>
          <Button size="sm" variant="ghost" onClick={() => setFound(null)}>
            Show newest
          </Button>
        </div>
      )}
      {found && !found.papers.some((p) => !p.practice) && <AskForPaper key={found.course} course={found.course} university={university} asked={found.asked} online={online} signedIn={signedIn} />}
      {!found && overview?.wanted?.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold tracking-wide text-stone-500 uppercase">Students are asking for</p>
          <p className="text-sm text-stone-600">Written one of these? Solve it above and share it to the bank.</p>
          <div className="flex flex-wrap gap-2" aria-label="Courses students are asking for">
            {overview.wanted.map(({ course, count }) => (
              <button
                key={course}
                type="button"
                onClick={() => search(course)}
                className="rounded-full bg-amber-50 px-3 py-1.5 text-sm font-semibold text-amber-900 ring-1 ring-amber-200 transition hover:bg-amber-100"
              >
                {course} <span className="font-normal text-amber-700">· {count} asked</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {!found && overview && !overview.papers.length && (
        <p className="rounded-xl bg-brand-50 p-4 text-sm text-brand-900 ring-1 ring-brand-100">
          The bank is just starting. Solve a past paper above and share it, and it’ll be the first one here.
        </p>
      )}

      {(busy || (online && !overview && !error)) && <SkeletonRows count={busy ? 3 : 4} label={busy ? 'Finding papers' : 'Loading the bank'} />}
      {!busy && papers.length > 0 && (
        <ul className="space-y-2">
          {!found && <li className="text-xs font-semibold tracking-wide text-stone-500 uppercase">Newest</li>}
          {papers.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => onOpen(p.id)} className="card flex w-full items-center gap-4 p-4 text-left transition hover:shadow-card-hover">
                {p.practice ? (
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                    <NotebookPen className="size-5" strokeWidth={2.25} aria-hidden />
                  </span>
                ) : (
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <Users className="size-5" strokeWidth={2.25} aria-hidden />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-stone-900">
                    {p.course}
                    {p.year && <span className="font-normal text-stone-500"> · {p.year}</span>}
                  </span>
                  <span className="block truncate text-sm text-stone-500">
                    {(p.practice
                      ? ['Practice paper by StudyPack', `${p.count} question${p.count === 1 ? '' : 's'}`]
                      : [p.university, `${p.count} question${p.count === 1 ? '' : 's'}`, `shared ${sharedDate.format(p.at)}`]
                    ).join(' · ')}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

// "2 past papers for EEE 207", "No past papers for EEE 207 yet, 1 practice paper"...
function foundLine({ course, papers }, university) {
  const where = university ? ` at ${university}` : ''
  const practice = papers.filter((p) => p.practice).length
  const real = papers.length - practice
  const extra = practice ? ` · ${practice} practice paper${practice === 1 ? '' : 's'}` : ''
  if (!papers.length) return `No papers for ${course}${where} yet.`
  if (!real) return `No past papers for ${course}${where} yet${extra}`
  return `${real} past paper${real === 1 ? '' : 's'} for ${course}${where}${extra}`
}

// No papers for a course yet: ask for it (no account needed), or be the
// first to share one.
function AskForPaper({ course, university, asked, online, signedIn }) {
  const [count, setCount] = useState(asked)
  const [done, setDone] = useState(() => askedBefore(course))
  const [emailed, setEmailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const others = done ? count - 1 : count

  async function ask() {
    setBusy(true)
    setError('')
    try {
      const { asked: total, emailed: willEmail } = await askForPaper(course, university)
      rememberAsked(course)
      setEmailed(Boolean(willEmail))
      setCount(Math.max(total, 1))
      setDone(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3 rounded-xl bg-brand-50 p-4 text-sm text-brand-900 ring-1 ring-brand-100">
      {done ? (
        <p className="flex items-start gap-2 font-semibold" role="status">
          <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden />
          <span>
            You’ve asked for {course}
            {others > 0 ? `, and so have ${others} other student${others === 1 ? '' : 's'}` : ''}.{' '}
            {emailed ? 'We’ll email you the moment someone shares it.' : 'We’ll show it to students who can share it. Check back here before your exam.'}
          </span>
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <p className="min-w-0 flex-1">
            {count > 0 ? (
              <>
                <strong>
                  {count} student{count === 1 ? ' has' : 's have'} asked for {course}.
                </strong>{' '}
                Ask too, so it moves up the list.
              </>
            ) : (
              <>
                <strong>Need {course}?</strong> Ask for it, and we’ll show students who’ve written it that it’s wanted.
              </>
            )}
          </p>
          <Button size="sm" variant="primary" icon={busy ? Loader2 : BellRing} onClick={ask} disabled={busy || !online}>
            Ask for this paper
          </Button>
        </div>
      )}
      {error && (
        <p className="text-amber-800" role="alert">
          {error}
        </p>
      )}
      {!done && !signedIn && <p className="text-brand-800">Sign in first and we’ll email you when it’s shared.</p>}
      <p className="text-brand-800">
        Written it already? Solve a {course} paper above, then tap <strong>Share to the bank</strong>.
      </p>
    </div>
  )
}

// Under a student's own solved paper: share it to the bank, or (once shared)
// share its link. Calls onShared(bankId) so the paper remembers it.
export function ShareToBank({ paper, signedIn, authReady, online, onShared, openNonce }) {
  const [open, setOpen] = useState(false)
  // "Share to the bank" tapped in the nudge above the paper: open the form.
  const [openedFor, setOpenedFor] = useState(openNonce)
  if (openedFor !== openNonce) {
    setOpenedFor(openNonce)
    if (openNonce) setOpen(true)
  }
  const [course, setCourse] = useState(() => cleanCourse(paper.course))
  const [university, setUniversity] = useState(savedUniversity)
  const [year, setYear] = useState(paper.year ?? '')
  const [sat, setSat] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const uniList = useId()

  if (paper.bankId) {
    return (
      <div id="share-to-bank" className="card flex scroll-mt-24 flex-wrap items-center gap-3 p-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
          <Users className="size-5" aria-hidden />
        </span>
        <p className="min-w-0 flex-1 text-sm text-stone-700">
          <span className="font-semibold text-stone-900">In the past-paper bank.</span> Send the link to your class group.
        </p>
        <ShareMenu size="sm" url={paperUrl(paper.bankId, 'paper-share')} text={`${paper.course || 'Past'} questions, solved step by step on StudyPack`} />
      </div>
    )
  }

  if (!open) {
    return (
      <div id="share-to-bank" className="card flex scroll-mt-24 flex-wrap items-center gap-3 p-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
          <Share2 className="size-5" aria-hidden />
        </span>
        <p className="min-w-0 flex-1 text-sm text-stone-700">
          <span className="font-semibold text-stone-900">Help your coursemates.</span> Share these solutions to the past-paper bank so the next class can find them.
        </p>
        <Button size="sm" variant="primary" onClick={() => setOpen(true)} disabled={!online}>
          Share to the bank
        </Button>
      </div>
    )
  }

  const ready = cleanCourse(course).length >= 3 && university.trim().length >= 2 && sat && (!year || cleanYear(year))

  async function submit(e) {
    e.preventDefault()
    if (!ready) return
    setBusy(true)
    setError('')
    try {
      const { id } = await sharePaper({ ...paper, course: cleanCourse(course), university: university.trim(), year: cleanYear(year) })
      rememberUniversity(university.trim())
      onShared(id)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const field = 'mt-1 h-11 w-full rounded-xl bg-stone-50 px-3 text-[15px] text-stone-900 ring-1 ring-stone-200 outline-none focus:ring-2 focus:ring-brand-400'
  return (
    <form id="share-to-bank" className="card scroll-mt-24 space-y-4 p-5" onSubmit={submit} aria-label="Share to the past-paper bank">
      <p className="font-bold text-stone-900">Share to the past-paper bank</p>
      {!signedIn ? (
        <div className="space-y-2">
          <p className="text-sm text-stone-600">Sign in to share.</p>
          <div className="min-h-10">{authReady && <SignIn text="continue_with" />}</div>
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-[1fr_2fr_1fr]">
            <label className="text-sm font-semibold text-stone-700">
              Course code
              <input className={field} value={course} onChange={(e) => setCourse(e.target.value)} placeholder="EEE 207" required />
            </label>
            <label className="text-sm font-semibold text-stone-700">
              University
              <input className={field} value={university} onChange={(e) => setUniversity(e.target.value)} list={uniList} placeholder="University of Lagos" required />
              <datalist id={uniList}>
                {UNIVERSITIES.map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>
            </label>
            <label className="text-sm font-semibold text-stone-700">
              Session <span className="font-normal text-stone-400">(optional)</span>
              <input className={field} value={year} onChange={(e) => setYear(e.target.value)} placeholder="2023/2024" inputMode="numeric" />
            </label>
          </div>
          <label className="flex items-start gap-2 text-sm text-stone-700">
            <input type="checkbox" className="mt-0.5 size-4 accent-brand-600" checked={sat} onChange={(e) => setSat(e.target.checked)} />
            <span>This exam has already been written. It isn’t a paper for an exam that hasn’t happened yet.</span>
          </label>
          <p className="text-xs text-stone-500">
            Only the questions and Neo’s working are shared, not your photos, name or email. Anyone with the link can see it. Papers reported by several students are taken down.
          </p>
          {error && (
            <p className="text-sm text-amber-800" role="alert">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="primary" icon={busy ? Loader2 : Share2} disabled={!ready || busy || !online}>
              Share
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </>
      )}
    </form>
  )
}

// Save, Share and Report for a paper from the bank: small round buttons, with
// the share options or report reasons opening underneath.
export function BankPaperBar({ paper, saved, signedIn, onSave }) {
  const [open, setOpen] = useState(null) // 'share' | 'report'
  const reporting = open === 'report'
  const [reported, setReported] = useState(false)
  const [error, setError] = useState('')
  const url = useMemo(() => paperUrl(paper.id, 'paper-share'), [paper.id])
  const toggle = (what) => setOpen((o) => (o === what ? null : what))

  async function report(reason) {
    setError('')
    try {
      await reportPaper(paper.id, reason)
      setReported(true)
      setOpen(null)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="space-y-3 border-t border-stone-100 pt-4">
      <div className="grid grid-cols-3 gap-2">
        <RoundAction icon={saved ? BookmarkCheck : Bookmark} label={saved ? 'Saved' : 'Save'} onClick={onSave} disabled={saved} active={saved} />
        <RoundAction icon={Share2} label="Share" onClick={() => toggle('share')} expanded={open === 'share'} />
        <RoundAction icon={reported ? Check : Flag} label={reported ? 'Reported' : 'Report'} onClick={() => toggle('report')} expanded={reporting} disabled={reported} />
      </div>
      {open === 'share' && (
        <ShareMenu size="sm" className="justify-center" url={url} text={`${paper.course} ${paper.practice ? 'practice questions, with worked answers' : 'past questions, solved step by step'} on StudyPack`} />
      )}
      {reported && <p className="text-center text-sm text-stone-500">Thanks, we’ll check it.</p>}
      {reporting && (
        <div className="space-y-2 rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200" role="group" aria-label="What’s wrong with this paper?">
          {!signedIn ? (
            <p className="text-sm text-stone-600">Sign in to report a problem.</p>
          ) : (
            <>
              <p className="text-sm font-semibold text-stone-900">What’s wrong?</p>
              <div className="flex flex-wrap gap-2">
                {REPORT_REASONS.map((r) => (
                  <Button key={r.id} size="sm" onClick={() => report(r.id)}>
                    {r.label}
                  </Button>
                ))}
              </div>
            </>
          )}
          {error && (
            <p className="text-sm text-amber-800" role="alert">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function RoundAction({ icon: Icon, label, onClick, disabled, active, expanded }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-expanded={expanded}
      className="group flex flex-col items-center gap-1.5 rounded-2xl py-1 text-xs font-semibold text-stone-600 transition disabled:cursor-default"
    >
      <span
        className={`flex size-11 items-center justify-center rounded-full ring-1 transition ${
          active || expanded ? 'bg-brand-50 text-brand-700 ring-brand-200' : 'bg-white text-stone-700 ring-stone-200 group-enabled:group-hover:bg-stone-50'
        }`}
      >
        <Icon className="size-5" strokeWidth={2.25} aria-hidden />
      </span>
      {label}
    </button>
  )
}
