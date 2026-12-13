import { BarChart3, Gauge, Gift, KeyRound, LogIn, LogOut, MessagesSquare } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import BottomSheet from './BottomSheet.jsx'
import { DISCORD_URL, X_URL } from '../config.js'
import { MIN_PASSWORD, setAccountPassword, useEmailSignIn } from '../lib/auth.js'
import GoogleButton from './GoogleButton.jsx'
import { XLogo } from './ShareMenu.jsx'
import SignIn, { PasswordInput } from './SignIn.jsx'
import UsageBars from './UsageBars.jsx'
import { Badge, Button } from './ui.jsx'

// The top bar's account control. Signed out: Google's sign-in button (just
// the "G" on phones, where the bar is tight), or, when email codes are on, a
// Sign in button opening both ways. Signed in: the student's avatar, which
// opens a small menu with their plan, usage, and Sign out. On phones the menu
// and the sign-in box open as a bottom sheet instead (BottomSheet.jsx).
export default function AccountMenu({ user, onSignOut, billing, onOpenPlans, onOpenStats }) {
  const wide = useMediaQuery('(min-width: 640px)')
  const emailEnabled = useEmailSignIn()
  if (!user && emailEnabled) return <SignInMenu wide={wide} />
  if (!user) return wide ? <GoogleButton size="medium" text="signin" /> : <GoogleButton size="medium" type="icon" />
  return <SignedIn wide={wide} user={user} onSignOut={onSignOut} billing={billing} onOpenPlans={onOpenPlans} onOpenStats={onOpenStats} />
}

// Closes the menu on a click outside it or Escape. Not for the bottom sheet,
// which is outside `ref` and closes itself.
function usePopover(enabled = true) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open || !enabled) return
    const onPointer = (e) => !ref.current?.contains(e.target) && setOpen(false)
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, enabled])
  return { open, setOpen, ref }
}

// The dropdown under the button on wide screens; a bottom sheet on phones.
function Popup({ wide, label, role = 'dialog', onClose, className = '', children }) {
  if (!wide) {
    return (
      <BottomSheet onClose={onClose} label={label}>
        <div role={role === 'dialog' ? undefined : role} aria-label={role === 'dialog' ? undefined : label}>
          {children}
        </div>
      </BottomSheet>
    )
  }
  return (
    <div
      role={role}
      aria-label={label}
      className={`animate-page-in absolute right-0 z-40 mt-2 max-w-[calc(100vw-2rem)] rounded-2xl bg-white shadow-elevated ring-1 ring-stone-200 ${className}`}
    >
      {children}
    </div>
  )
}

function SignInMenu({ wide }) {
  const { open, setOpen, ref } = usePopover(wide)
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand-600 px-4 text-sm font-semibold whitespace-nowrap text-white shadow-brand transition hover:bg-brand-700 active:scale-[0.98]"
      >
        <LogIn className="size-4" strokeWidth={2.25} aria-hidden />
        Sign in
      </button>
      {open && (
        <Popup wide={wide} label="Sign in" onClose={() => setOpen(false)} className="w-80 p-5">
          <p className="mb-1 font-semibold text-stone-900">Sign in to StudyPack</p>
          <p className="mb-4 text-sm text-stone-500">It’s free. Your packs follow you to every device.</p>
          <SignIn className="max-w-none" />
        </Popup>
      )}
    </div>
  )
}

function SignedIn({ wide, user, onSignOut, billing, onOpenPlans, onOpenStats }) {
  const planName = billing?.plans?.find((p) => p.id === billing.plan)?.name
  const { open, setOpen, ref } = usePopover(wide)
  const emailEnabled = useEmailSignIn()

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Account: ${user.name || user.email}`}
        className="flex size-8 items-center justify-center overflow-hidden rounded-full bg-brand-100 text-sm font-bold text-brand-700 ring-2 ring-white transition hover:ring-brand-200"
      >
        <Avatar user={user} />
      </button>
      {open && (
        <Popup wide={wide} label="Account" role="menu" onClose={() => setOpen(false)} className="w-72 p-2">
          <div className="px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              {user.name && <p className="truncate font-semibold text-stone-900">{user.name}</p>}
              {planName && <Badge tone={billing.plan === 'free' ? 'stone' : 'brand'}>{planName}</Badge>}
            </div>
            <p className="truncate text-sm text-stone-500">{user.email}</p>
          </div>
          {billing?.usage && (
            <div className="border-y border-stone-100 px-3 py-3">
              <UsageBars billing={billing} compact />
            </div>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onOpenPlans()
            }}
            className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-3 text-left text-[15px] font-semibold sm:py-2 sm:text-sm text-stone-700 transition hover:bg-stone-100"
          >
            <Gauge className="size-4" strokeWidth={2.25} aria-hidden />
            {billing?.plan === 'free' ? 'Upgrade plan' : 'Plans & usage'}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onOpenPlans()
              // The invite card is on the plans page.
              setTimeout(() => document.getElementById('invite')?.scrollIntoView({ behavior: 'smooth' }), 400)
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-3 text-left text-[15px] font-semibold sm:py-2 sm:text-sm text-stone-700 transition hover:bg-stone-100"
          >
            <Gift className="size-4" strokeWidth={2.25} aria-hidden />
            Invite friends, get free days
          </button>
          {DISCORD_URL && (
            <a
              role="menuitem"
              href={DISCORD_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-3 text-left text-[15px] font-semibold sm:py-2 sm:text-sm text-stone-700 transition hover:bg-stone-100"
            >
              <MessagesSquare className="size-4" strokeWidth={2.25} aria-hidden />
              Join our Discord
            </a>
          )}
          {emailEnabled && user.email && <PasswordItem hasPassword={user.hasPassword} />}
          <a
            role="menuitem"
            href={X_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-3 text-left text-[15px] font-semibold sm:py-2 sm:text-sm text-stone-700 transition hover:bg-stone-100"
          >
            <XLogo className="size-3.5" />
            Follow us on X
          </a>
          {user.isAdmin && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                onOpenStats()
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-3 text-left text-[15px] font-semibold sm:py-2 sm:text-sm text-stone-700 transition hover:bg-stone-100"
            >
              <BarChart3 className="size-4" strokeWidth={2.25} aria-hidden />
              Sales, referrals & reviews
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onSignOut()
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-3 text-left text-[15px] font-semibold sm:py-2 sm:text-sm text-stone-700 transition hover:bg-stone-100"
          >
            <LogOut className="size-4" strokeWidth={2.25} aria-hidden />
            Sign out
          </button>
        </Popup>
      )}
    </div>
  )
}

function Avatar({ user }) {
  const [broken, setBroken] = useState(false)
  if (user.picture && !broken) {
    // Google's avatar host refuses requests that carry a Referer.
    return <img src={user.picture} alt="" referrerPolicy="no-referrer" className="size-full object-cover" onError={() => setBroken(true)} />
  }
  return <span aria-hidden>{(user.name || user.email || '?').trim().charAt(0).toUpperCase()}</span>
}

function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const list = window.matchMedia(query)
    const onChange = () => setMatches(list.matches)
    list.addEventListener('change', onChange)
    return () => list.removeEventListener('change', onChange)
  }, [query])
  return matches
}

// Set or change the password for signing in with this account's email
// (server/passwords.js), so they don't need a code each time.
function PasswordItem({ hasPassword }) {
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [state, setState] = useState('') // '' | 'busy' | 'saved' | error message
  if (!open) {
    return (
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          setOpen(true)
          setState('')
        }}
        className="flex w-full items-center gap-2 rounded-lg px-3 py-3 text-left text-[15px] font-semibold sm:py-2 sm:text-sm text-stone-700 transition hover:bg-stone-100"
      >
        <KeyRound className="size-4" strokeWidth={2.25} aria-hidden />
        {state === 'saved' ? 'Password saved' : hasPassword ? 'Change password' : 'Set a password'}
      </button>
    )
  }
  async function save(e) {
    e.preventDefault()
    if (password.length < MIN_PASSWORD) return setState(`Use at least ${MIN_PASSWORD} characters.`)
    setState('busy')
    try {
      await setAccountPassword(password)
      setPassword('')
      setState('saved')
      setOpen(false)
    } catch (err) {
      setState(err.message)
    }
  }
  return (
    <form onSubmit={save} className="space-y-2 rounded-lg bg-stone-50 px-3 py-3">
      <label htmlFor="account-password" className="block text-sm font-semibold text-stone-800">
        {hasPassword ? 'New password' : 'Choose a password'}
      </label>
      <PasswordInput id="account-password" value={password} onChange={setPassword} autoComplete="new-password" />
      <p className="text-xs text-stone-500">At least {MIN_PASSWORD} characters. Then sign in with your email and this password, no code needed.</p>
      {state && state !== 'busy' && (
        <p role="alert" className="text-xs text-red-700">
          {state}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm" variant="primary" disabled={state === 'busy'}>
          {state === 'busy' ? 'Saving…' : 'Save'}
        </Button>
        <Button size="sm" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
