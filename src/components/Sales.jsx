import { Loader2, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { formatNaira } from '../lib/billing.js'
import { Badge, Button } from './ui.jsx'

// For StudyPack's admins: who's paying, on which plan, when each plan ends,
// and recent sales (server/sales.js, GET /api/referrals?sales=1).

const PLAN_NAMES = { plus: 'Plus', pro: 'Pro', max: 'Max' }
const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' })
const dateTime = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' })
const DAY = 24 * 60 * 60 * 1000

export default function Sales() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [now, setNow] = useState(() => Date.now())

  const load = useCallback(() => {
    fetch('/api/referrals?sales=1', { cache: 'no-store' })
      .then(async (res) => {
        const body = await res.json().catch(() => null)
        if (!res.ok || !body) throw new Error(body?.error || 'Couldn’t load sales.')
        setData(body)
        setNow(Date.now())
        setError('')
      })
      .catch((err) => setError(err.message))
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const s = data?.summary
  return (
    <section aria-labelledby="sales-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="sales-heading" className="text-xl font-bold text-stone-900">
          Sales
        </h2>
        <Button size="sm" variant="ghost" icon={RefreshCw} onClick={load}>
          Refresh
        </Button>
      </div>
      {error && <p className="text-sm text-rose-700">{error}</p>}
      {!data && !error && (
        <div className="flex justify-center py-8" role="status">
          <Loader2 className="size-6 animate-spin text-brand-600" aria-label="Loading" />
        </div>
      )}
      {s && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Tile label="This month" value={formatNaira(s.monthNaira)} note={`${s.monthSales} payment${s.monthSales === 1 ? '' : 's'}`} />
            <Tile
              label="Paying students now"
              value={s.subscribers}
              note={Object.entries(s.byPlan).map(([plan, n]) => `${n} ${PLAN_NAMES[plan] ?? plan}`).join(' · ') || 'None yet'}
            />
            <Tile label="Ending this week" value={s.endingSoon} note="Without auto-renew: worth a reminder" />
          </div>

          <div className="card overflow-x-auto">
            <h3 className="px-4 pt-4 font-semibold text-stone-900">Paying students</h3>
            {data.subscribers.length === 0 ? (
              <p className="px-4 py-4 text-sm text-stone-500">No one is on a paid plan right now.</p>
            ) : (
              <table className="mt-2 w-full min-w-[32rem] text-left text-sm">
                <thead className="border-b border-stone-200 text-xs tracking-wide text-stone-500 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Student</th>
                    <th className="px-4 py-3 font-semibold">Plan</th>
                    <th className="px-4 py-3 font-semibold">Ends</th>
                    <th className="px-4 py-3 font-semibold">Renews</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {data.subscribers.map((sub) => {
                    const days = Math.ceil((sub.periodEnd - now) / DAY)
                    return (
                      <tr key={sub.userId}>
                        <td className="max-w-[14rem] truncate px-4 py-3 font-medium text-stone-900" title={sub.email ?? sub.userId}>
                          {sub.email ?? <span className="text-stone-500">Unknown email</span>}
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone="brand">{PLAN_NAMES[sub.plan] ?? sub.plan}</Badge>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                          {date.format(sub.periodEnd)}{' '}
                          <span className={days <= 7 && !sub.autoRenew ? 'font-semibold text-amber-700' : 'text-stone-500'}>({days} day{days === 1 ? '' : 's'})</span>
                        </td>
                        <td className="px-4 py-3">{sub.autoRenew ? 'Card, monthly' : <span className="text-stone-500">No</span>}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>

          <div className="card overflow-x-auto">
            <h3 className="px-4 pt-4 font-semibold text-stone-900">Recent payments</h3>
            {data.sales.length === 0 ? (
              <p className="px-4 py-4 text-sm text-stone-500">Payments show here as they come in. Ones from before this list existed are counted in the links table below.</p>
            ) : (
              <table className="mt-2 w-full min-w-[36rem] text-left text-sm">
                <thead className="border-b border-stone-200 text-xs tracking-wide text-stone-500 uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">When</th>
                    <th className="px-4 py-3 font-semibold">Student</th>
                    <th className="px-4 py-3 font-semibold">For</th>
                    <th className="px-4 py-3 text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {data.sales.map((sale) => (
                    <tr key={sale.reference}>
                      <td className="px-4 py-3 whitespace-nowrap text-stone-600 tabular-nums">{dateTime.format(sale.at)}</td>
                      <td className="max-w-[14rem] truncate px-4 py-3 font-medium text-stone-900" title={sale.reference}>
                        {sale.email ?? sale.userId}
                      </td>
                      <td className="px-4 py-3 text-stone-700">
                        {PLAN_NAMES[sale.plan] ?? sale.plan}
                        {sale.months > 1 ? ` · ${sale.months}-month pass` : ''}
                        {sale.autoRenew ? ' · card renewal' : ''}
                        {sale.via === 'gumroad' ? ' · Gumroad' : ''}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatNaira(sale.amountNaira)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </section>
  )
}

function Tile({ label, value, note }) {
  return (
    <div className="card p-4">
      <p className="text-xs font-semibold tracking-wide text-stone-500 uppercase">{label}</p>
      <p className="mt-1 text-2xl font-extrabold text-stone-900 tabular-nums">{value}</p>
      <p className="mt-0.5 text-xs text-stone-500">{note}</p>
    </div>
  )
}
