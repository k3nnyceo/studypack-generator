import { BadgeCheck, BookMarked, Check, Loader2, Plus, Search, Share2, Sparkles, Trash2, TriangleAlert, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatResetTime } from '../lib/billing.js'
import { groupByDepartment } from '../lib/departments.js'
import { matchPacks, nearPacks, popularPacks } from '../lib/packSearch.js'
import { packLabel, packMessage, shareUrl } from '../lib/shareLinks.js'
import ShareMenu from './ShareMenu.jsx'
import SignIn from './SignIn.jsx'
import { Badge, Button, Eyebrow, SkeletonCards, SkeletonLine } from './ui.jsx'

// The Pack library: ready-made packs from StudyPack (verified) and from
// students who chose to share. Adding one copies it into the student's own
// library, using one of the day's adds (Free 5, Pro 15, Max 40). Every pack
// can be shared as a link (/?pack=<id>); `highlightId` is the pack a shared
// link opened, shown here until the visitor signs in to open it.
export default function PackLibrary({
  shared,
  user,
  showSignIn,
  ownPrints,
  busyId,
  error,
  onAdd,
  onRemove,
  onOpenPlans,
  canUpgrade,
  highlightId = null,
  inviteCode = null,
  onNewPack,
}) {
  const [query, setQuery] = useState('')
  const [sharingId, setSharingId] = useState(null)
  const highlighted = highlightId ? shared?.packs?.find((p) => p.id === highlightId) : null

  const groups = useMemo(() => groupByDepartment(matchPacks(shared?.packs ?? [], query)), [shared, query])

  const allowance = shared?.allowance
  const left = allowance ? Math.max(0, allowance.limit - allowance.used) : null

  return (
    <div className="space-y-8">
      <div>
        <Eyebrow>Pack library</Eyebrow>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-stone-900">Ready-made study packs</h1>
        <p className="mt-1 max-w-2xl text-stone-500">
          Add a pack to your library and study it straight away: guide, flashcards and quiz. Verified packs are published by
          StudyPack; others were shared by students.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <label className="relative w-full max-w-sm">
          <span className="sr-only">Search packs</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by department, course or topic"
            className="h-10 w-full rounded-xl border border-stone-300 bg-white pr-3 pl-9 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-200 focus:outline-none"
          />
        </label>
        {allowance && (
          <p className="text-sm text-stone-500" role="status">
            <span className="font-semibold text-stone-800 tabular-nums">{left}</span> of {allowance.limit} adds left today
            {allowance.used > 0 && ` · resets ${formatResetTime(allowance.resetsAt)}`}
          </p>
        )}
      </div>

      {!user && showSignIn && (
        <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
          <p className="font-semibold text-stone-900">
            {highlighted
              ? `Sign in to open ${packLabel({ course: highlighted.course, title: highlighted.topic })} · ${highlighted.topic}. It’s free.`
              : 'Sign in to add packs to your library. It’s free.'}
          </p>
          <SignIn text="signin_with" />
        </div>
      )}

      {error && (
        <div
          className={`flex gap-3 rounded-xl p-4 text-sm ring-1 ${error.reason ? 'bg-amber-50 text-amber-900 ring-amber-200' : 'bg-rose-50 text-rose-900 ring-rose-200'}`}
          role="alert"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div className="min-w-0">
            <p>
              {error.message}
              {error.resetsAt && ` More from ${formatResetTime(error.resetsAt)}.`}
            </p>
            {error.reason && canUpgrade && (
              <Button size="sm" variant="primary" icon={Sparkles} onClick={onOpenPlans} className="mt-3">
                Get more with a paid plan
              </Button>
            )}
          </div>
        </div>
      )}

      {!shared ? (
        <section className="space-y-3">
          <SkeletonLine className="h-3.5 w-48" />
          <SkeletonCards count={6} label="Loading the Pack library" />
        </section>
      ) : groups.length === 0 && query.trim() ? (
        <NoMatches query={query.trim()} packs={shared.packs ?? []} onPick={setQuery} onClear={() => setQuery('')} onNewPack={onNewPack} />
      ) : groups.length === 0 ? (
        <div className="card px-6 py-14 text-center text-stone-500">No packs yet. Share one from your library to start it off.</div>
      ) : (
        groups.map((group) => (
          <section key={group.department} aria-label={group.department}>
            <h2 className="mb-3 text-sm font-semibold text-stone-700">
              {group.department}
              {group.codes.length > 0 && <span className="font-medium text-stone-500"> ({group.codes.join(', ')})</span>}
              <span className="font-medium text-stone-500">
                {' '}
                · {group.items.length} pack{group.items.length === 1 ? '' : 's'}
              </span>
            </h2>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {group.items.map((pack) => {
                const owned = ownPrints.has(pack.fingerprint)
                const label = packLabel({ course: pack.course, title: pack.topic })
                return (
                  <li
                    key={pack.id}
                    className={`card flex flex-col p-5 ${pack.id === highlightId ? 'ring-2 ring-brand-500' : ''}`}
                  >
                    <span className="flex flex-wrap items-center gap-2">
                      {pack.verified ? (
                        <Badge tone="brand">
                          <BadgeCheck className="size-3.5" aria-hidden /> Verified
                        </Badge>
                      ) : (
                        <Badge>
                          <Users className="size-3.5" aria-hidden /> Shared by a student
                        </Badge>
                      )}
                      {pack.mine && <Badge tone="emerald">Shared by you</Badge>}
                    </span>
                    <span className="mt-3 flex items-start gap-2.5">
                      <BookMarked className="mt-0.5 size-5 shrink-0 text-brand-500" strokeWidth={2} aria-hidden />
                      <span className="min-w-0">
                        <span className="block font-semibold leading-snug text-stone-900">{pack.topic}</span>
                        {pack.topic !== pack.title && <span className="mt-0.5 block text-sm leading-snug text-stone-500">{pack.title}</span>}
                      </span>
                    </span>
                    <span className="mt-3 text-xs font-medium text-stone-500">
                      {pack.modules} module{pack.modules === 1 ? '' : 's'}
                    </span>
                    <div className="mt-auto flex items-center gap-2 pt-5">
                      <Button
                        size="sm"
                        variant={owned ? undefined : 'primary'}
                        icon={owned ? Check : busyId === pack.id ? Loader2 : Plus}
                        disabled={(!user && !owned) || busyId !== null}
                        onClick={() => onAdd(pack)}
                      >
                        {owned ? 'In your library · Open' : busyId === pack.id ? 'Adding…' : 'Add to my library'}
                      </Button>
                      <button
                        type="button"
                        onClick={() => setSharingId((id) => (id === pack.id ? null : pack.id))}
                        aria-expanded={sharingId === pack.id}
                        aria-label={`Share ${pack.topic}`}
                        title="Share this pack"
                        className={`ml-auto flex size-9 items-center justify-center rounded-xl transition ${
                          sharingId === pack.id ? 'bg-brand-50 text-brand-700' : 'text-stone-500 hover:bg-stone-100 hover:text-stone-800'
                        }`}
                      >
                        <Share2 className="size-4" strokeWidth={2.25} aria-hidden />
                      </button>
                      {(pack.mine || shared.canModerate) && !pack.readyMade && (
                        <button
                          type="button"
                          onClick={() => onRemove(pack)}
                          disabled={busyId !== null}
                          aria-label={`Remove ${pack.topic} from the Pack library`}
                          title="Remove from the Pack library"
                          className="flex size-9 items-center justify-center rounded-xl text-stone-500 transition hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="size-4" strokeWidth={2.25} aria-hidden />
                        </button>
                      )}
                    </div>
                    {sharingId === pack.id && (
                      <ShareMenu
                        size="sm"
                        className="mt-3"
                        text={packMessage({ label })}
                        url={shareUrl({ packId: pack.id, ref: inviteCode ?? 'share-pack' })}
                      />
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  )
}

// A search that found nothing: the closest packs (or popular ones), and a way
// to make the pack from your own notes.
function NoMatches({ query, packs, onPick, onClear, onNewPack }) {
  const near = nearPacks(packs, query)
  const list = near.length ? near : popularPacks(packs)
  return (
    <div className="card space-y-5 p-5" role="status">
      <div>
        <p className="font-semibold text-stone-900">No packs for “{query}” yet</p>
        <p className="mt-1 text-sm text-stone-500">Check the course code, or try the topic instead, like “thermodynamics”.</p>
      </div>
      {list.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold tracking-wide text-stone-500 uppercase">{near.length ? 'Closest matches' : 'Popular packs'}</p>
          <ul className="space-y-2">
            {list.map((pack) => (
              <li key={pack.id}>
                <button
                  type="button"
                  onClick={() => onPick(packLabel({ course: pack.course, title: pack.topic }))}
                  className="flex w-full items-center gap-3 rounded-xl bg-stone-50 p-3 text-left ring-1 ring-stone-200 transition hover:bg-brand-50 hover:ring-brand-200"
                >
                  <BookMarked className="size-5 shrink-0 text-brand-500" strokeWidth={2} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-stone-900">{packLabel({ course: pack.course, title: pack.topic })}</span>
                    <span className="block truncate text-xs text-stone-500">{pack.topic}</span>
                  </span>
                  {pack.verified && <BadgeCheck className="size-4 shrink-0 text-brand-600" aria-label="Verified" />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="space-y-3 rounded-xl bg-brand-50 p-4 ring-1 ring-brand-100">
        <p className="text-sm text-brand-900">
          Have the notes or slides for {query}? Upload them and StudyPack builds the guide, flashcards and quiz for you.
        </p>
        <div className="flex flex-wrap gap-2">
          {onNewPack && (
            <Button size="sm" variant="primary" icon={Sparkles} onClick={onNewPack}>
              Make a pack from my notes
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={onClear}>
            Clear search
          </Button>
        </div>
      </div>
    </div>
  )
}
