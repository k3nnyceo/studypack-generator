import { Loader2, Mail } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from './ui.jsx'

// "Weekly progress email" on the Today screen: a Sunday summary of the week
// (server/weeklyEmail.js), only for students who turn it on. Hidden when the
// server can't send email.
const api = (method, body) =>
  fetch('/api/library?weekly=1', {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  }).then(async (res) => {
    const data = await res.json().catch(() => null)
    if (!res.ok || !data) throw new Error(data?.error || 'Couldn’t change weekly emails. Please try again.')
    return data
  })

export default function WeeklyEmail({ user }) {
  const userId = user?.id
  const [state, setState] = useState(null) // { on, available }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!userId) return
    let stopped = false
    api('GET')
      .then((data) => !stopped && setState(data))
      .catch(() => !stopped && setState({ on: false, available: false }))
    return () => {
      stopped = true
    }
  }, [userId])

  if (!state?.available) return null
  const toggle = async () => {
    setBusy(true)
    setError('')
    try {
      setState(await api('PUT', { on: !state.on }))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card flex flex-wrap items-center gap-4 p-5 sm:px-6" aria-labelledby="weekly-email">
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${state.on ? 'bg-brand-600 text-white' : 'bg-brand-50 text-brand-600'}`}>
        <Mail className="size-5" strokeWidth={2.25} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <h2 id="weekly-email" className="font-bold text-stone-900">
          Weekly progress email {state.on && <span className="text-sm font-semibold text-brand-600">· on</span>}
        </h2>
        <p className="text-sm text-stone-600">
          Every Sunday evening, your week in one email: time studied, cards reviewed, quiz scores and the exams coming up. Sent to{' '}
          <span className="font-medium text-stone-800">{user.email}</span>.
        </p>
        {error && (
          <p className="mt-1 text-sm text-rose-700" role="alert">
            {error}
          </p>
        )}
      </div>
      {busy ? (
        <Loader2 className="size-5 animate-spin text-stone-400" aria-label="Working" />
      ) : state.on ? (
        <Button size="sm" onClick={toggle}>
          Turn off
        </Button>
      ) : (
        <Button size="sm" variant="primary" onClick={toggle}>
          Turn on
        </Button>
      )}
    </section>
  )
}
