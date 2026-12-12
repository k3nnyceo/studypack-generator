import { ArrowLeft, BookOpen, Crown, ImageDown, LogOut, Megaphone, Plus, RefreshCw, Trash2, Trophy, Users, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { MAX_CLASS_NAME, MAX_DAY_MINUTES, MAX_NAME, POINTS } from '../lib/classBoard.js'
import { classPack, classUrl, clearPendingClass, deleteClass, dismissNudge, nudgeDismissed, shareNudge, inviteText, winnerText, joinClass, leaveClass, myClasses, openClass, rememberName, removeMember, savedName, startClass } from '../lib/classes.js'
import { syncProgressNow } from '../lib/progressSync.js'
import { winnerFileName, winnerJpeg } from '../lib/winnerImage.js'
import ShareMenu from './ShareMenu.jsx'
import ConfirmSheet from './ConfirmSheet.jsx'
import SignIn from './SignIn.jsx'
import { Button, Disclosure, Eyebrow } from './ui.jsx'

// Class leaderboards (src/lib/classes.js): the student's classes and a form to
// start one, or one class's weekly board. `linkId` is a class from a ?class=
// link, opened once (`onLinkUsed`). `entries` is the library, for picking the
// class pack and spotting it's already there; `onAddPack(guide)` saves and
// opens the class pack, `onOpenPack(entry)` opens the library's copy.
export default function ClassBoard({ user, authReady, online, entries, linkId, onLinkUsed, onAddPack, onOpenPack }) {
  const [selected, setSelected] = useState(linkId)
  useEffect(() => {
    if (linkId) onLinkUsed?.()
  }, [linkId, onLinkUsed])
  // Signed in and looking at the class: the saved invite has done its job.
  useEffect(() => {
    if (user && selected) clearPendingClass()
  }, [user, selected])

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Eyebrow>Class leaderboard</Eyebrow>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-stone-900">Study with your class</h1>
        <p className="mt-2 text-stone-600">
          Start a class, drop the link in your class group, and see who studies most each week. Focus time, quizzes and flashcards all earn points, and the table starts again every Monday.
        </p>
      </div>
      {!user && selected ? (
        <ClassInvite id={selected} authReady={authReady} />
      ) : !user ? (
        <section className="card space-y-3 p-6">
          <p className="font-semibold text-stone-900">Sign in to start or join a class</p>
          <div className="min-h-10">{authReady && <SignIn text="continue_with" />}</div>
        </section>
      ) : selected ? (
        <ClassView key={selected} id={selected} user={user} online={online} entries={entries} onBack={() => setSelected(null)} onAddPack={onAddPack} onOpenPack={onOpenPack} />
      ) : (
        <ClassList user={user} online={online} entries={entries} onOpen={setSelected} />
      )}
    </div>
  )
}

// A class link opened before signing in: which class it is (the server's
// preview: name, starter, size and pack), then sign-in. Once they're signed
// in, ClassView shows the join step.
function ClassInvite({ id, authReady }) {
  const [state, setState] = useState({ c: null, error: '' })
  useEffect(() => {
    let live = true
    openClass(id).then(
      (data) => live && setState({ c: data.class, error: '' }),
      (err) => live && setState({ c: null, error: err.status === 404 || err.status === 400 ? err.message : '' }),
    )
    return () => {
      live = false
    }
  }, [id])
  const { c, error } = state

  return (
    <section className="card space-y-4 p-6">
      {error ? (
        <p className="font-semibold text-stone-900">{error}</p>
      ) : (
        <div>
          <p className="text-sm font-semibold text-brand-700">You’re invited to a class leaderboard</p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-stone-900">{c ? c.name : 'Your class'}</h2>
          {c && (
            <p className="mt-1 flex items-center gap-1.5 text-sm text-stone-500">
              <Users className="size-4" aria-hidden="true" />
              {c.members} {c.members === 1 ? 'student' : 'students'} · started by {c.ownerName}
            </p>
          )}
          {c?.pack && (
            <p className="mt-3 flex items-start gap-2 rounded-xl bg-brand-50 p-3 text-sm text-stone-700">
              <BookOpen className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" />
              <span>
                Class pack: <span className="font-semibold text-stone-900">{c.pack.title}</span>
              </span>
            </p>
          )}
        </div>
      )}
      <div className="space-y-3 border-t border-stone-100 pt-4">
        <p className="font-semibold text-stone-900">{error ? 'Sign in to start or join a class' : 'Sign in to join. It’s free.'}</p>
        <p className="text-sm text-stone-500">Classmates only see the name you pick for the board, never your email.</p>
        <div className="min-h-10">{authReady && <SignIn text="continue_with" />}</div>
      </div>
    </section>
  )
}

const field = 'w-full rounded-xl bg-stone-50 px-3 h-11 text-[15px] text-stone-900 ring-1 ring-stone-200 outline-none focus:ring-2 focus:ring-brand-400'

function ClassList({ user, online, entries, onOpen }) {
  const [classes, setClasses] = useState(null)
  const [error, setError] = useState('')
  const [making, setMaking] = useState(false)

  useEffect(() => {
    let live = true
    syncProgressNow()
      .then(myClasses)
      .then((list) => live && setClasses(list))
      .catch((err) => live && setError(err.message))
    return () => {
      live = false
    }
  }, [])

  return (
    <>
      {error && <p className="text-sm text-red-700">{error}</p>}
      {classes?.length > 0 && (
        <section className="card divide-y divide-stone-100" aria-label="Your classes">
          {classes.map((c) => (
            <button key={c.id} type="button" onClick={() => onOpen(c.id)} className="flex w-full items-center gap-4 p-4 text-left transition hover:bg-stone-50">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                <Users className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold text-stone-900">{c.name}</span>
                <span className="block text-sm text-stone-500">
                  {c.members} student{c.members === 1 ? '' : 's'}
                  {c.pack ? ` · ${c.pack.title}` : ''}
                  {c.isOwner ? ' · you started it' : ''}
                </span>
              </span>
              <span className="text-right">
                <span className="block text-lg font-extrabold text-stone-900">{c.place ? `#${c.place}` : '–'}</span>
                <span className="block text-xs text-stone-500">{c.points} pts</span>
              </span>
            </button>
          ))}
        </section>
      )}
      {classes && !making && (
        <section className="card flex flex-col items-center gap-3 p-6 text-center">
          <p className="font-semibold text-stone-900">{classes.length ? 'Start another class' : 'You’re not in a class yet'}</p>
          <p className="max-w-md text-sm text-stone-500">Course reps: start one for your course and share the link. Got a link from your class? Just open it.</p>
          <Button variant="primary" icon={Plus} onClick={() => setMaking(true)} disabled={!online}>
            Start a class
          </Button>
        </section>
      )}
      {making && <StartForm user={user} entries={entries} onCancel={() => setMaking(false)} onStarted={(c) => onOpen(c.id)} />}
      {!classes && !error && <p className="text-sm text-stone-500">Loading your classes…</p>}
    </>
  )
}

function StartForm({ user, entries, onCancel, onStarted }) {
  const [name, setName] = useState('')
  const [me, setMe] = useState(() => savedName(user.id, user.name?.split(' ')[0] ?? ''))
  const [packId, setPackId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const synced = entries.filter((e) => e.synced)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const c = await startClass({ name, displayName: me, packId })
      rememberName(user.id, me.trim())
      onStarted(c)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <form className="card space-y-4 p-6" onSubmit={submit}>
      <p className="text-lg font-bold text-stone-900">Start a class</p>
      <label className="block text-sm font-semibold text-stone-700">
        Class name
        <input className={`${field} mt-1`} value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_CLASS_NAME} placeholder="e.g. EEE 207 · 300L" required />
      </label>
      <label className="block text-sm font-semibold text-stone-700">
        Your name on the board
        <input className={`${field} mt-1`} value={me} onChange={(e) => setMe(e.target.value)} maxLength={MAX_NAME} placeholder="e.g. Ada" required />
      </label>
      <label className="block text-sm font-semibold text-stone-700">
        Class pack <span className="font-normal text-stone-400">(optional)</span>
        <select className={`${field} mt-1`} value={packId} onChange={(e) => setPackId(e.target.value)}>
          <option value="">No pack: any studying counts</option>
          {synced.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title || e.topic}
            </option>
          ))}
        </select>
        <span className="mt-1 block text-xs font-normal text-stone-500">
          Classmates can add it to their library in one tap, and only quizzes and flashcards from it earn points.
          {entries.length > synced.length ? ' Packs still syncing to your account show up here once they’re done.' : ''}
        </span>
      </label>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" disabled={busy}>
          {busy ? 'Starting…' : 'Start the class'}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

function ClassView({ id, user, online, entries, onBack, onAddPack, onOpenPack }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [asking, setAsking] = useState(null)

  // Bumped to load the board again (after joining, removing, or Refresh).
  const [version, setVersion] = useState(0)
  const load = () => setVersion((v) => v + 1)
  // Set when the starter hides the share nudge (kept in storage until next week).
  const [, setNudgeHidden] = useState(false)
  useEffect(() => {
    let live = true
    syncProgressNow()
      .then(() => openClass(id))
      .then((next) => {
        if (!live) return
        setData(next)
        setError('')
      })
      .catch((err) => live && setError(err.message))
    return () => {
      live = false
    }
  }, [id, version])

  async function act(label, fn) {
    setBusy(label)
    setError('')
    try {
      await fn()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  const back = (
    <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-500 hover:text-stone-800">
      <ArrowLeft className="size-4" aria-hidden /> Your classes
    </button>
  )
  if (!data) {
    return (
      <div className="space-y-3">
        {back}
        {error ? <p className="text-sm text-red-700">{error}</p> : <p className="text-sm text-stone-500">Loading the class…</p>}
      </div>
    )
  }
  const c = data.class
  if (!c.isMember) return <JoinCard c={c} user={user} online={online} back={back} onJoined={load} />

  const inLibrary = c.pack && entries.find((e) => e.fingerprint === c.pack.fingerprint)
  const leader = data.board[0]
  // The starter's nudge to share again takes the place of the plain share buttons.
  const nudge = c.isOwner && !nudgeDismissed(c.id, data.week) ? shareNudge({ name: c.name, members: c.members, lastWeek: data.lastWeek, week: data.week }) : null
  return (
    <div className="space-y-6">
      {back}
      <section className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-2xl font-extrabold text-stone-900">{c.name}</h2>
            <p className="mt-1 text-sm text-stone-500">
              {c.members} student{c.members === 1 ? '' : 's'} · started by {c.ownerName}
            </p>
          </div>
          {!nudge && <ShareMenu text={inviteText(c.name)} url={classUrl(c.id)} size="sm" />}
        </div>
        {c.pack && (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-brand-50 p-3">
            <BookOpen className="size-5 text-brand-700" aria-hidden />
            <span className="min-w-0 flex-1 text-sm text-stone-700">
              Class pack: <span className="font-semibold">{c.pack.title}</span>
            </span>
            {inLibrary ? (
              <Button size="sm" onClick={() => onOpenPack(inLibrary)}>
                Open it
              </Button>
            ) : (
              <Button size="sm" variant="primary" disabled={!online || busy === 'pack'} onClick={() => act('pack', async () => onAddPack(await classPack(c.id)))}>
                {busy === 'pack' ? 'Adding…' : 'Add to my library'}
              </Button>
            )}
          </div>
        )}
      </section>

      {nudge && (
        <ShareNudge
          nudge={nudge}
          url={classUrl(c.id)}
          picture={nudge.kind === 'week' && data.lastTop?.length > 0 ? <WinnerPicture c={c} data={data} primary /> : null}
          onHide={() => {
            dismissNudge(c.id, data.week)
            setNudgeHidden(true)
          }}
        />
      )}

      {data.lastWeek?.length > 0 && (
        <div className="space-y-2.5 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="flex items-center gap-2">
            <Crown className="size-4 shrink-0" aria-hidden />
            <span>
              Last week’s top: <span className="font-semibold">{data.lastWeek.map((w) => w.name).join(' & ')}</span> with {data.lastWeek[0].points} points
            </span>
          </p>
          {!nudge && data.lastTop?.length > 0 && <WinnerPicture c={c} data={data} />}
        </div>
      )}

      <section className="card overflow-hidden" aria-labelledby="board-title">
        <div className="flex items-center justify-between gap-3 border-b border-stone-100 px-5 py-4">
          <h3 id="board-title" className="flex items-center gap-2 font-bold text-stone-900">
            <Trophy className="size-5 text-amber-500" aria-hidden /> This week
          </h3>
          <span className="flex items-center gap-2 text-xs text-stone-500">
            {weekLabel(data.week)}
            <button type="button" onClick={load} aria-label="Refresh" className="rounded-lg p-1 hover:bg-stone-100">
              <RefreshCw className="size-4" aria-hidden />
            </button>
          </span>
        </div>
        {leader && leader.points === 0 && <p className="px-5 pt-4 text-sm text-stone-500">No points yet this week. Start a focus session or a quiz to take the lead.</p>}
        <ol className="divide-y divide-stone-100">
          {data.board.map((row) => (
            <li key={row.mid} className={`flex items-center gap-3 px-5 py-3 ${row.me ? 'bg-brand-50/60' : ''}`}>
              <span
                className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-extrabold ${row.place === 1 && row.points > 0 ? 'bg-amber-400 text-white' : row.place <= 3 && row.points > 0 ? 'bg-amber-100 text-amber-800' : 'bg-stone-100 text-stone-600'}`}
              >
                {row.place}
              </span>
              <span className="min-w-0 flex-1">
                {/* A long name shortens; "You" always shows. */}
                <span className="flex min-w-0 items-baseline gap-1.5">
                  <span className="truncate font-semibold text-stone-900">{row.name}</span>
                  {row.me && <span className="shrink-0 text-xs font-bold text-brand-700">You</span>}
                </span>
                <span className="block text-xs text-stone-500">
                  {row.minutes} min focus · {row.answered} quiz · {row.cards} cards
                </span>
              </span>
              <span className="text-right font-extrabold text-stone-900">{row.points}</span>
              {c.isOwner && !row.me && (
                <button
                  type="button"
                  aria-label={`Remove ${row.name}`}
                  className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-red-600"
                  disabled={Boolean(busy)}
                  onClick={() =>
                    setAsking({
                      title: `Remove ${row.name} from the class?`,
                      body: 'They drop off the table. They can join again with the invite link.',
                      confirmLabel: 'Remove',
                      busyLabel: 'Removing…',
                      run: () => act('remove', async () => (await removeMember(c.id, row.mid), load())),
                    })
                  }
                >
                  <X className="size-4" aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ol>
      </section>

      {error && <p className="text-sm text-red-700">{error}</p>}

      <Disclosure summary="How points work">
        <ul className="list-disc space-y-1 pl-5 text-sm text-stone-600">
          <li>
            {POINTS.minute} point a minute of focus time (up to {MAX_DAY_MINUTES} minutes a day)
          </li>
          <li>{POINTS.answer} points a quiz question answered</li>
          <li>{POINTS.card} point a flashcard reviewed</li>
          {c.pack && <li>Quizzes and flashcards count from the class pack only</li>}
          <li>Each question and card counts once a week. The table starts again on Monday.</li>
          <li>Your points update when your phone or laptop syncs, usually within a couple of minutes.</li>
          <li>Turn on daily reminders on the Today screen to hear when someone passes you, and who came top each Monday.</li>
        </ul>
      </Disclosure>

      <div className="flex flex-wrap gap-2">
        {c.isOwner ? (
          <Button
            variant="ghost"
            icon={Trash2}
            disabled={Boolean(busy)}
            onClick={() =>
              setAsking({
                title: `Delete “${c.name}” for everyone?`,
                body: 'The table and its members go for good. This can’t be undone.',
                confirmLabel: 'Delete the class',
                busyLabel: 'Deleting…',
                run: () => act('delete', async () => (await deleteClass(c.id), onBack())),
              })
            }
          >
            Delete the class
          </Button>
        ) : (
          <Button
            variant="ghost"
            icon={LogOut}
            disabled={Boolean(busy)}
            onClick={() =>
              setAsking({
                title: `Leave “${c.name}”?`,
                body: 'You drop off the table. You can join again with the invite link.',
                confirmLabel: 'Leave',
                busyLabel: 'Leaving…',
                run: () => act('leave', async () => (await leaveClass(c.id), onBack())),
              })
            }
          >
            Leave the class
          </Button>
        )}
      </div>
      {asking && <ConfirmSheet {...asking} danger onConfirm={asking.run} onClose={() => setAsking(null)} />}
    </div>
  )
}

function JoinCard({ c, user, online, back, onJoined }) {
  const [me, setMe] = useState(() => savedName(user.id, user.name?.split(' ')[0] ?? ''))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await joinClass(c.id, me)
      rememberName(user.id, me.trim())
      await onJoined()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }
  return (
    <div className="space-y-3">
      {back}
      <form className="card space-y-4 p-6" onSubmit={submit}>
        <div>
          <p className="text-2xl font-extrabold text-stone-900">{c.name}</p>
          <p className="mt-1 text-sm text-stone-500">
            {c.members} student{c.members === 1 ? '' : 's'} · started by {c.ownerName}
            {c.pack ? ` · class pack: ${c.pack.title}` : ''}
          </p>
        </div>
        <label className="block text-sm font-semibold text-stone-700">
          Your name on the board
          <input className={`${field} mt-1`} value={me} onChange={(e) => setMe(e.target.value)} maxLength={MAX_NAME} placeholder="e.g. Ada" required />
          <span className="mt-1 block text-xs font-normal text-stone-500">Your classmates see this name and your weekly points. Never your email.</span>
        </label>
        {error && <p className="text-sm text-red-700">{error}</p>}
        <Button type="submit" variant="primary" icon={Users} disabled={busy || !online}>
          {busy ? 'Joining…' : 'Join the class'}
        </Button>
      </form>
    </div>
  )
}

const short = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' })
// For the class starter: share the link again (src/lib/classes.js
// shareNudge), with a message to post. Hidden until next week on X.
function ShareNudge({ nudge, url, picture, onHide }) {
  return (
    <section className="rounded-2xl bg-brand-50 p-4 ring-1 ring-brand-100 sm:p-5" aria-labelledby="nudge-title">
      <div className="flex items-start gap-3">
        <Megaphone className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden />
        <div className="min-w-0 flex-1">
          <h3 id="nudge-title" className="font-bold text-stone-900">
            {nudge.title}
          </h3>
          <p className="mt-1 text-sm text-stone-600">{nudge.body}</p>
          {picture && <div className="mt-3">{picture}</div>}
          <ShareMenu text={nudge.text} url={url} size="sm" className="mt-3" />
        </div>
        <button
          type="button"
          aria-label="Hide until next week"
          className="-mt-1 -mr-1 rounded-lg p-1.5 text-stone-400 hover:bg-brand-100 hover:text-stone-700"
          onClick={onHide}
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
    </section>
  )
}

function weekLabel(week) {
  if (!week) return ''
  return `${short.format(week.start)} – ${short.format(week.end - 1)}`
}

// Last week's winner as a picture (src/lib/winnerImage.js): the phone's share
// sheet with the picture and the message, so it can go straight to WhatsApp
// Status; where there's no such sheet (most laptops), it's saved instead.
function WinnerPicture({ c, data, primary = false }) {
  const [state, setState] = useState('') // '' | 'busy' | 'saved' | error message
  async function share() {
    setState('busy')
    try {
      const url = classUrl(c.id)
      const blob = await winnerJpeg({ className: c.name, top: data.lastTop, week: data.week, site: new URL(url).host })
      const file = new File([blob], winnerFileName(c.name), { type: 'image/jpeg' })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: `${winnerText(c.name, data.lastWeek)} ${url}` })
        setState('')
      } else {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(file)
        a.download = file.name
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 10000)
        setState('saved')
      }
    } catch (err) {
      // Closing the share sheet isn't an error.
      setState(err?.name === 'AbortError' ? '' : 'Couldn’t make the picture. Please try again.')
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <Button size="sm" variant={primary ? 'primary' : 'secondary'} icon={ImageDown} disabled={state === 'busy'} onClick={share}>
        {state === 'busy' ? 'Making it…' : 'Share the winner picture'}
      </Button>
      {state === 'saved' && <span className="text-xs text-stone-600">Saved to your downloads.</span>}
      {state && state !== 'busy' && state !== 'saved' && (
        <span role="alert" className="text-xs text-red-700">
          {state}
        </span>
      )}
    </div>
  )
}
