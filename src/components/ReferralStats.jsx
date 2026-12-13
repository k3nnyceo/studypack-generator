import { Link2, Loader2, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { formatNaira } from '../lib/billing.js'
import { classStats } from '../lib/classes.js'
import { fetchReviews } from '../lib/reviews.js'
import { moderation, paperUrl, REPORT_REASONS, setPaperHidden } from '../lib/paperBank.js'
import CopyButton from './CopyButton.jsx'
import Sales from './Sales.jsx'
import { Badge, Button, Eyebrow } from './ui.jsx'

// For StudyPack's admins (ADMIN_EMAILS): which share links bring visits,
// sign-ups and paying students, plus a builder for new links. Sales (who's
// paying and recent payments) come first.
export default function ReferralStats() {
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [code, setCode] = useState('')

  const load = useCallback(() => {
    fetch('/api/referrals', { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json().catch(() => null)
        if (!res.ok || !data) throw new Error(data?.error || 'Couldn’t load the stats.')
        setRows(data.rows)
        setError('')
      })
      .catch((err) => setError(err.message))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const clean = code.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32)
  const link = `${window.location.origin}/?ref=${clean}`
  const total = (key) => (rows ?? []).reduce((n, r) => n + (r[key] ?? 0), 0)
  // Sign-ups per visit through the link: which post or ad brings students who stay.
  const joined = (signups, visits) => (visits ? `${Math.round((signups / visits) * 100)}%` : '–')

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow>Admin</Eyebrow>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-stone-900">Sales and growth</h1>
        </div>
      </div>

      <Daily />
      <Sales />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-stone-900">Where students come from</h2>
          <p className="mt-1 max-w-2xl text-sm text-stone-500">
            Each student counts for the first link they arrived through, so their sign-up and payments are credited to it.
          </p>
        </div>
        <Button size="sm" variant="ghost" icon={RefreshCw} onClick={load}>
          Refresh
        </Button>
      </div>

      <section className="card space-y-3 p-5" aria-label="Make a link">
        <label htmlFor="ref-code" className="flex items-center gap-2 font-semibold text-stone-900">
          <Link2 className="size-4 text-brand-600" strokeWidth={2.25} aria-hidden />
          Make a share link
        </label>
        <p className="text-sm text-stone-500">One per channel or ambassador: tiktok, whatsapp-eee, ada…</p>
        <div className="flex flex-wrap items-center gap-3">
          <input
            id="ref-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="tiktok"
            className="h-10 w-40 rounded-lg border border-stone-300 bg-white px-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200"
          />
          {clean && (
            <>
              <code className="min-w-0 break-all rounded-lg bg-stone-100 px-3 py-2 text-sm text-stone-800">{link}</code>
              <CopyButton text={link} label="Copy link" />
            </>
          )}
        </div>
      </section>

      {error && <p className="text-sm text-rose-700">{error}</p>}
      {!rows && !error && (
        <div className="flex justify-center py-12" role="status">
          <Loader2 className="size-6 animate-spin text-brand-600" aria-label="Loading" />
        </div>
      )}
      {rows && (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[38rem] text-left text-sm">
            <thead className="border-b border-stone-200 text-xs uppercase tracking-wide text-stone-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Link</th>
                <th className="px-4 py-3 text-right font-semibold">Visits</th>
                <th className="px-4 py-3 text-right font-semibold">Sign-ups</th>
                <th className="px-4 py-3 text-right font-semibold">Joined</th>
                <th className="px-4 py-3 text-right font-semibold">Paying students</th>
                <th className="px-4 py-3 text-right font-semibold">Payments</th>
                <th className="px-4 py-3 text-right font-semibold">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 tabular-nums">
              {rows.map((r) => (
                <tr key={r.ref}>
                  <td className="px-4 py-3 font-semibold text-stone-900">{r.ref === 'direct' ? 'No link (direct)' : r.ref}</td>
                  <td className="px-4 py-3 text-right">{r.visits ?? '–'}</td>
                  <td className="px-4 py-3 text-right">{r.signups}</td>
                  <td className="px-4 py-3 text-right text-stone-500">{joined(r.signups, r.visits)}</td>
                  <td className="px-4 py-3 text-right">{r.payers}</td>
                  <td className="px-4 py-3 text-right">{r.payments}</td>
                  <td className="px-4 py-3 text-right">{formatNaira(r.revenue)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-stone-200 font-semibold text-stone-900 tabular-nums">
              <tr>
                <td className="px-4 py-3">Total</td>
                <td className="px-4 py-3 text-right">{total('visits')}</td>
                <td className="px-4 py-3 text-right">{total('signups')}</td>
                <td className="px-4 py-3 text-right" />
                <td className="px-4 py-3 text-right">{total('payers')}</td>
                <td className="px-4 py-3 text-right">{total('payments')}</td>
                <td className="px-4 py-3 text-right">{formatNaira(total('revenue'))}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      <ClassStats />
      <Reviews />
      <BankModeration />
    </div>
  )
}

// Day by day in Lagos time (server/daily.js): visitors, sign-ups, packs made, papers
// solved and payments, with this week against last week, to see whether a
// post or an ad did anything. Counting started in December 2026.
function Daily() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  const fetchDaily = useCallback(() => {
    fetch('/api/referrals?daily=1', { cache: 'no-store' })
      .then(async (res) => {
        const d = await res.json().catch(() => null)
        if (!res.ok || !d) throw new Error(d?.error || 'Couldn’t load the daily numbers.')
        setData(d)
        setError('')
      })
      .catch((err) => setError(err.message))
      .finally(() => setBusy(false))
  }, [])
  useEffect(() => {
    fetchDaily()
  }, [fetchDaily])
  const load = () => {
    setBusy(true)
    fetchDaily()
  }

  const week = (from, key) => (data?.days ?? []).slice(from, from + 7).reduce((n, d) => n + d[key], 0)
  const vs = (key, fmt = (n) => n) => `${fmt(week(7, key))} the week before`
  // Sign-ups as a share of new visitors: how many of the people an ad brings stay.
  const rate = (signups, fresh) => (fresh ? `${Math.round((signups / fresh) * 100)}% of new visitors · ` : '')
  const tiles = data
    ? [
        ['Visitors', week(0, 'visits'), `${week(0, 'newVisitors')} new · ${vs('visits')}`],
        ['Sign-ups', week(0, 'signups'), rate(week(0, 'signups'), week(0, 'newVisitors')) + vs('signups')],
        ['Packs made', week(0, 'packs'), vs('packs')],
        ['Revenue', formatNaira(week(0, 'naira')), vs('naira', formatNaira)],
      ]
    : []
  const label = (day, i) =>
    i === 0 ? 'Today' : new Date(`${day}T12:00:00Z`).toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', timeZone: 'UTC' })

  return (
    <section aria-labelledby="daily-heading" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 id="daily-heading" className="text-xl font-bold text-stone-900">
            Day by day
          </h2>
          <p className="mt-0.5 text-sm text-stone-500">Last 7 days, Lagos time.</p>
        </div>
        <Button size="sm" variant="ghost" icon={busy ? Loader2 : RefreshCw} onClick={load} disabled={busy}>
          Refresh
        </Button>
      </div>
      {error && <p className="text-sm text-rose-700">{error}</p>}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {tiles.map(([name, value, note]) => (
              <div key={name} className="card p-4">
                <p className="text-xs font-semibold tracking-wide text-stone-500 uppercase">{name}</p>
                <p className="mt-1 truncate text-2xl font-bold text-stone-900 tabular-nums">{value}</p>
                <p className="text-xs text-stone-500">{note}</p>
              </div>
            ))}
          </div>
          <div className="card overflow-x-auto p-0">
            <table className="w-full text-sm">
              <caption className="sr-only">The last 14 days, newest first</caption>
              <thead className="border-b border-stone-200 text-left text-xs font-semibold text-stone-500 uppercase sm:tracking-wide">
                <tr>
                  <th className="px-3 py-3 sm:px-4">Day</th>
                  <th className="px-1.5 py-3 text-right sm:px-4">
                    <span className="sm:hidden">Visits</span>
                    <span className="max-sm:hidden">Visitors</span>
                  </th>
                  <th className="px-1.5 py-3 text-right sm:px-4">
                    <span className="sm:hidden">Joined</span>
                    <span className="max-sm:hidden">Sign-ups</span>
                  </th>
                  <th className="px-1.5 py-3 text-right sm:px-4">Packs</th>
                  <th className="px-1.5 py-3 text-right sm:px-4">Solves</th>
                  <th className="px-3 py-3 text-right sm:px-4">Paid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 tabular-nums">
                {data.days.map((d, i) => (
                  <tr key={d.day} className={i === 7 ? 'border-t-2 border-stone-200' : undefined}>
                    <td className="px-3 py-2.5 whitespace-nowrap text-stone-700 sm:px-4">{label(d.day, i)}</td>
                    <td className="px-1.5 py-2.5 text-right sm:px-4">{d.visits}</td>
                    <td className="px-1.5 py-2.5 text-right font-semibold text-stone-900 sm:px-4">{d.signups}</td>
                    <td className="px-1.5 py-2.5 text-right sm:px-4">{d.packs}</td>
                    <td className="px-1.5 py-2.5 text-right sm:px-4">{d.solves}</td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap sm:px-4">{d.naira ? formatNaira(d.naira) : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}

// Class leaderboards (server/classes.js classStats): how many classes and
// students, who studied this week, and each class newest first, so it's
// clear which course reps got their class going.
function ClassStats() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  const fetchStats = useCallback(
    () =>
      classStats()
        .then((d) => (setData(d), setError('')))
        .catch((err) => setError(err.message))
        .finally(() => setBusy(false)),
    [],
  )
  useEffect(() => {
    fetchStats()
  }, [fetchStats])
  const load = () => {
    setBusy(true)
    fetchStats()
  }

  const t = data?.totals
  const tiles = t
    ? [
        ['Classes', t.classes, t.newThisWeek ? `${t.newThisWeek} new this week` : 'None new this week'],
        ['Students in classes', t.students, 'Each counted once'],
        ['Studied this week', t.activeThisWeek, `${t.activeLastWeek} last week`],
      ]
    : []
  const day = (at) => new Date(at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' })
  return (
    <section aria-labelledby="classes-heading" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="classes-heading" className="text-xl font-bold text-stone-900">
          Classes
        </h2>
        <Button size="sm" variant="ghost" icon={busy ? Loader2 : RefreshCw} onClick={load} disabled={busy}>
          Refresh
        </Button>
      </div>
      {error && <p className="text-sm text-rose-700">{error}</p>}
      {t && (
        <div className="grid gap-3 sm:grid-cols-3">
          {tiles.map(([label, value, note]) => (
            <div key={label} className="card p-4">
              <p className="text-xs font-semibold tracking-wide text-stone-500 uppercase">{label}</p>
              <p className="mt-1 text-2xl font-bold text-stone-900 tabular-nums">{value}</p>
              <p className="text-xs text-stone-500">{note}</p>
            </div>
          ))}
        </div>
      )}
      {data?.classes.length === 0 && <p className="text-sm text-stone-500">No classes yet. Course reps start them from the Class screen.</p>}
      {data?.classes.length > 0 && (
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-sm">
            <caption className="px-3 pt-3 text-left text-xs text-stone-500 sm:px-4">New = joined this week. Studied = scored points this week (Monday to Sunday).</caption>
            <thead className="border-b border-stone-200 text-left text-xs font-semibold tracking-wide text-stone-500 uppercase">
              <tr>
                <th className="px-3 py-3 sm:px-4">Class</th>
                <th className="px-2 py-3 text-right sm:px-4">In it</th>
                <th className="px-2 py-3 text-right sm:px-4">New</th>
                <th className="px-2 py-3 text-right sm:px-4">Studied</th>
                <th className="px-3 py-3 text-right sm:px-4">Last wk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 tabular-nums">
              {data.classes.map((c) => (
                <tr key={c.id}>
                  <td className="px-3 py-3 sm:px-4">
                    <p className="font-semibold text-stone-900">{c.name}</p>
                    <p className="text-xs text-stone-500">
                      {c.ownerName} · started {day(c.createdAt)}
                      {c.pack && ` · ${c.pack.replace(/\s*[–—-]\s*study guide$/i, '')}`}
                    </p>
                  </td>
                  <td className="px-2 py-3 text-right sm:px-4">{c.members}</td>
                  <td className="px-2 py-3 text-right sm:px-4">{c.joinedThisWeek}</td>
                  <td className="px-2 py-3 text-right font-semibold text-stone-900 sm:px-4">{c.activeThisWeek}</td>
                  <td className="px-3 py-3 text-right sm:px-4">{c.activeLastWeek}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

// Ratings and reviews from students (server/reviews.js), newest first.
function Reviews() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    fetchReviews()
      .then(setData)
      .catch((err) => setError(err.message))
  }, [])

  return (
    <section aria-labelledby="reviews-heading" className="space-y-3">
      <h2 id="reviews-heading" className="flex flex-wrap items-baseline gap-x-3 text-xl font-bold text-stone-900">
        Reviews
        {data?.count > 0 && (
          <span className="text-sm font-semibold text-stone-500">
            ★ {data.average} average from {data.count} review{data.count === 1 ? '' : 's'}
          </span>
        )}
      </h2>
      {error && <p className="text-sm text-rose-700">{error}</p>}
      {data?.count === 0 && <p className="text-sm text-stone-500">No reviews yet. Students are asked after finishing a quiz.</p>}
      {data?.reviews?.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {data.reviews.map((r) => (
            <li key={`${r.email}-${r.at}`} className="card space-y-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-amber-500" aria-label={`${r.rating} of 5 stars`}>
                  {'★'.repeat(r.rating)}
                  <span className="text-stone-300">{'★'.repeat(5 - r.rating)}</span>
                </span>
                {r.public ? <Badge tone="emerald">OK to show publicly</Badge> : <Badge>Private</Badge>}
              </div>
              {r.comment && <p className="text-sm whitespace-pre-wrap text-stone-800">{r.comment}</p>}
              <p className="text-xs text-stone-500">
                {r.name || 'No name'} · {r.email} · {r.plan} · {new Date(r.at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

// The past-paper bank: papers students reported (several reports hide one
// until it's looked at here). Show brings a paper back for good; Hide takes
// it down.
function BankModeration() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(null)
  const load = useCallback(() => {
    moderation()
      .then(setData)
      .catch((err) => setError(err.message))
  }, [])
  useEffect(() => {
    load()
  }, [load])

  async function toggle(paper) {
    setBusy(paper.id)
    try {
      await setPaperHidden(paper.id, !paper.hidden)
      load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(null)
    }
  }

  const label = (id) => REPORT_REASONS.find((r) => r.id === id)?.label ?? id
  return (
    <section aria-labelledby="bank-mod-heading" className="space-y-3">
      <h2 id="bank-mod-heading" className="flex flex-wrap items-baseline gap-x-3 text-xl font-bold text-stone-900">
        Past-paper bank
        {data && <span className="text-sm font-semibold text-stone-500">{data.total} shared</span>}
      </h2>
      {error && <p className="text-sm text-rose-700">{error}</p>}
      {data?.asks?.length > 0 && (
        <div className="card space-y-2 p-4">
          <p className="font-semibold text-stone-900">Most asked for</p>
          <ul className="divide-y divide-stone-100 text-sm">
            {data.asks.map((a) => (
              <li key={a.course} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2">
                <span className="font-semibold text-stone-900">{a.course}</span>
                <span className="text-stone-600">
                  {a.count} ask{a.count === 1 ? '' : 's'}
                </span>
                {a.papers > 0 ? <Badge tone="emerald">{a.papers} in the bank</Badge> : <Badge tone="amber">None yet</Badge>}
                {a.universities.length > 0 && <span className="w-full text-xs text-stone-500">{a.universities.map((u) => `${u.name} (${u.count})`).join(', ')}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {data?.papers.length === 0 && <p className="text-sm text-stone-500">No reported papers.</p>}
      {data?.papers.length > 0 && (
        <ul className="space-y-2">
          {data.papers.map((p) => (
            <li key={p.id} className="card flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <a href={paperUrl(p.id, 'admin')} target="_blank" rel="noreferrer" className="font-semibold text-brand-700 hover:underline">
                  {p.course} · {p.university}
                  {p.year && ` · ${p.year}`}
                </a>
                <p className="text-sm text-stone-500">
                  {Object.entries(p.reasons)
                    .map(([id, n]) => `${label(id)} (${n})`)
                    .join(', ') || 'No reports'}
                </p>
              </div>
              {p.hidden ? <Badge tone="rose">Hidden</Badge> : <Badge tone="emerald">Live</Badge>}
              <Button size="sm" onClick={() => toggle(p)} disabled={busy === p.id}>
                {p.hidden ? 'Show again' : 'Hide'}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
