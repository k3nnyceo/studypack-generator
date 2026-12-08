import { ArrowLeft, Eye, EyeOff, Mail } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { APPLE_CLIENT_ID } from '../config.js'
import { MIN_PASSWORD, requestEmailCode, signInWithApple, signInWithPassword, useEmailSignIn, verifyEmailCode } from '../lib/auth.js'
import GoogleButton from './GoogleButton.jsx'
import { Button } from './ui.jsx'

const RESEND_SECONDS = 60
const CODE_MINUTES = 10 // as long as a code works (server/emailSignIn.js)

// A code was sent: remembered for this tab, because a phone often reloads the
// page while the student is in their email app. Then they come back to the
// code box, not the start. (The code's challenge is in a cookie already.)
const SENT_KEY = 'studypack.signInSent.v1'
function readSent(now = Date.now()) {
  try {
    const sent = JSON.parse(sessionStorage.getItem(SENT_KEY) ?? 'null')
    return sent?.email && now - sent.at < CODE_MINUTES * 60 * 1000 ? sent : null
  } catch {
    return null
  }
}
function writeSent(email) {
  try {
    if (email) sessionStorage.setItem(SENT_KEY, JSON.stringify({ email, at: Date.now() }))
    else sessionStorage.removeItem(SENT_KEY)
  } catch {
    // Storage blocked: after a reload they start again.
  }
}

// The ways to sign in: Google's button, and (when the server can send email)
// an email address with its password, or a 6-digit code sent to it. A code
// rather than a link, so the student stays on this page with their notes
// instead of a new tab. With the code they can set a password for next time
// (that's also how a forgotten password is replaced).
// `text` is the Google button's wording ('signin_with', 'continue_with', ...).
export default function SignIn({ text = 'signin_with', className = '' }) {
  const emailEnabled = useEmailSignIn()
  const [step, setStep] = useState(() => (readSent() ? 'code' : 'start')) // 'start' | 'email' | 'code'

  return (
    <div className={`flex max-w-xs flex-col gap-3 ${className}`}>
      {step === 'start' && <GoogleButton text={text} />}
      {step === 'start' && APPLE_CLIENT_ID && <AppleButton />}
      {emailEnabled && <EmailSignIn step={step} setStep={setStep} />}
    </div>
  )
}

function EmailSignIn({ step, setStep }) {
  const [sentBefore] = useState(readSent)
  const [email, setEmail] = useState(sentBefore?.email ?? '')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  // On the code step: a password to set along with the code.
  const [wantPassword, setWantPassword] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [wait, setWait] = useState(() => (sentBefore ? Math.max(0, RESEND_SECONDS - Math.round((Date.now() - sentBefore.at) / 1000)) : 0))
  const codeInput = useRef(null)

  useEffect(() => {
    if (!wait) return
    const timer = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])
  useEffect(() => {
    if (step === 'code') codeInput.current?.focus()
  }, [step])

  async function send(e) {
    e?.preventDefault()
    setBusy(true)
    setError('')
    try {
      await requestEmailCode(email.trim())
      writeSent(email.trim())
      setCode('')
      setStep('code')
      setWait(RESEND_SECONDS)
    } catch (err) {
      if (err.sent) {
        // Asked again within the minute (often after the page reloaded):
        // the code already sent still works, so ask for it.
        writeSent(email.trim())
        setCode('')
        setStep('code')
        setWait(RESEND_SECONDS)
      } else setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function passwordSignIn() {
    setBusy(true)
    setError('')
    try {
      await signInWithPassword(email.trim(), password)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  async function verify(value = code) {
    if (wantPassword && newPassword.length < MIN_PASSWORD) {
      setError(`Use at least ${MIN_PASSWORD} characters for your password, or untick it.`)
      return
    }
    setBusy(true)
    setError('')
    try {
      await verifyEmailCode(email.trim(), value, wantPassword ? newPassword : '')
      writeSent(null)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  if (step === 'start') {
    return (
      <>
        <div className="flex items-center gap-3 text-xs font-semibold tracking-wide text-stone-400 uppercase">
          <span className="h-px flex-1 bg-stone-200" />
          or
          <span className="h-px flex-1 bg-stone-200" />
        </div>
        <Button icon={Mail} className="w-full" onClick={() => setStep('email')}>
          Continue with email
        </Button>
      </>
    )
  }

  const errorText = error && (
    <p role="alert" className="text-sm text-rose-700">
      {error}
    </p>
  )

  if (step === 'email') {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (password) passwordSignIn()
          else send()
        }}
        className="flex flex-col gap-2"
      >
        <label htmlFor="signin-email" className="text-sm font-semibold text-stone-800">
          Your email
        </label>
        <input
          id="signin-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          autoFocus
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="w-full rounded-xl bg-white px-3.5 py-2.5 text-stone-900 ring-1 ring-stone-300 outline-none placeholder:text-stone-400 focus:ring-2 focus:ring-brand-500"
        />
        <label htmlFor="signin-password" className="mt-1 text-sm font-semibold text-stone-800">
          Password <span className="font-normal text-stone-500">(if you’ve set one)</span>
        </label>
        <PasswordInput id="signin-password" value={password} onChange={setPassword} autoComplete="current-password" />
        {errorText}
        <Button type="submit" variant="primary" className="w-full" disabled={busy || !email.trim()}>
          {busy ? (password ? 'Signing in…' : 'Sending…') : password ? 'Sign in' : 'Send me a code'}
        </Button>
        <p className="text-xs text-stone-500">No password yet, or forgot it? Leave it empty. We’ll email you a code, and you can set a password then.</p>
        <button type="button" onClick={() => setStep('start')} className="inline-flex items-center gap-1 self-start text-sm font-medium text-stone-500 hover:text-stone-800">
          <ArrowLeft className="size-3.5" aria-hidden />
          Other ways to sign in
        </button>
      </form>
    )
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        verify()
      }}
      className="flex flex-col gap-2"
    >
      <p className="text-sm text-stone-600">
        We sent a 6-digit code to <span className="font-semibold text-stone-900">{email.trim()}</span>. It can take a minute, and check spam if
        it isn’t there.
      </p>
      {!wantPassword && (
        <label htmlFor="signin-code" className="sr-only">
          Code from the email
        </label>
      )}
      {wantPassword && (
        <>
          <label htmlFor="signin-new-password" className="text-sm font-semibold text-stone-800">
            New password <span className="font-normal text-stone-500">(at least {MIN_PASSWORD} characters)</span>
          </label>
          <PasswordInput id="signin-new-password" value={newPassword} onChange={setNewPassword} autoComplete="new-password" />
          <label htmlFor="signin-code" className="text-sm font-semibold text-stone-800">
            Code from the email
          </label>
        </>
      )}
      <input
        id="signin-code"
        ref={codeInput}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        value={code}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 6)
          setCode(digits)
          // A full code (typed, pasted or autofilled) signs straight in,
          // unless they're also choosing a password.
          if (digits.length === 6 && !busy && !wantPassword) verify(digits)
        }}
        placeholder="123456"
        className="w-full rounded-xl bg-white px-3.5 py-2.5 text-center text-2xl font-bold tracking-[0.4em] text-stone-900 tabular-nums ring-1 ring-stone-300 outline-none placeholder:text-stone-300 focus:ring-2 focus:ring-brand-500"
      />
      <label className="flex items-center gap-2 text-sm text-stone-700">
        <input
          type="checkbox"
          checked={wantPassword}
          onChange={(e) => {
            setWantPassword(e.target.checked)
            setError('')
          }}
          className="size-4 accent-brand-600"
        />
        Set a password, so next time you won’t need a code
      </label>
      {errorText}
      <Button type="submit" variant="primary" className="w-full" disabled={busy || code.length !== 6}>
        {busy ? 'Signing in…' : wantPassword ? 'Save password and sign in' : 'Sign in'}
      </Button>
      <div className="flex flex-wrap justify-between gap-2 text-sm font-medium">
        <button type="button" onClick={() => setStep('email')} className="text-stone-500 hover:text-stone-800">
          Change email
        </button>
        <button type="button" onClick={() => send()} disabled={busy || wait > 0} className="text-brand-700 hover:text-brand-800 disabled:text-stone-400">
          {wait > 0 ? `Send again in ${wait}s` : 'Send a new code'}
        </button>
      </div>
    </form>
  )
}

// A password box with Show/Hide, since phones make typos easy.
export function PasswordInput({ id, value, onChange, autoComplete }) {
  const [shown, setShown] = useState(false)
  return (
    <div className="relative">
      <input
        id={id}
        type={shown ? 'text' : 'password'}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl bg-white py-2.5 pr-11 pl-3.5 text-stone-900 ring-1 ring-stone-300 outline-none focus:ring-2 focus:ring-brand-500"
      />
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        aria-label={shown ? 'Hide password' : 'Show password'}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-stone-500 hover:text-stone-800"
      >
        {shown ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
      </button>
    </div>
  )
}

// "Sign in with Apple", in Apple's style: black with the white logo.
function AppleButton() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function go() {
    setBusy(true)
    setError('')
    try {
      await signInWithApple()
    } catch (err) {
      if (!err.cancelled) setError(err.message)
      setBusy(false)
    }
  }
  return (
    <>
      <button
        type="button"
        onClick={go}
        disabled={busy}
        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-black text-[15px] font-medium text-white ring-1 ring-white/20 transition hover:bg-stone-800 disabled:opacity-60"
      >
        <svg viewBox="0 0 384 512" className="size-4" fill="currentColor" aria-hidden>
          <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
        </svg>
        {busy ? 'Signing in…' : 'Sign in with Apple'}
      </button>
      {error && (
        <p role="alert" className="text-sm text-rose-700">
          {error}
        </p>
      )}
    </>
  )
}
