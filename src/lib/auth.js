import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { APPLE_CLIENT_ID, GOOGLE_CLIENT_ID, SIGN_IN_ENABLED } from '../config.js'
import { storedReferral } from './referral.js'

// Sign-in, with Google or with a code sent by email. Google's button gives
// us an ID token, which /api/auth verifies and turns into an HttpOnly session
// cookie (server/auth.js); an email code is checked the same way. The
// browser never sees the session itself, so "who am I" is asked of the server.
//
// On Chrome (including Android) the button uses FedCM: a native account sheet
// over the page, so the page never navigates away and uploaded notes are kept.

let googleReady
let onCredential = () => {}
let onEmailUser = () => {}

// Whether the server can send sign-in codes (it says so with the session).
let emailEnabled = false
const emailListeners = new Set()
function setEmailEnabled(value) {
  emailEnabled = value
  emailListeners.forEach((listener) => listener())
}
export function useEmailSignIn() {
  return useSyncExternalStore(
    (listener) => {
      emailListeners.add(listener)
      return () => emailListeners.delete(listener)
    },
    () => emailEnabled,
  )
}

// Emails a sign-in code; throws with a message to show.
export async function requestEmailCode(email) {
  await authFetch('POST', { action: 'email-code', email })
}

// Checks the code and signs in, setting `password` for next time if given;
// throws with a message to show.
export async function verifyEmailCode(email, code, password = '') {
  const data = await authFetch('POST', { action: 'email-verify', email, code, password: password || undefined, ref: storedReferral() })
  onEmailUser(data.user)
}

// Signs in with an email and password; throws with a message to show.
export async function signInWithPassword(email, password) {
  const data = await authFetch('POST', { action: 'password', email, password, ref: storedReferral() })
  onEmailUser(data.user)
}

// Signed in: sets or changes the password for the account's email.
export async function setAccountPassword(password) {
  const data = await authFetch('POST', { action: 'password-set', password })
  onEmailUser(data.user)
}

export const MIN_PASSWORD = 8 // server/passwords.js

// Sign in with Apple: Apple's script opens its sign-in in a popup and gives
// back an ID token, which /api/auth checks like Google's. Throws with a
// message to show, or with `cancelled` when they closed the popup.
let appleReady
function loadApple() {
  if (!appleReady) {
    appleReady = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js'
      script.async = true
      script.onload = () => {
        window.AppleID.auth.init({ clientId: APPLE_CLIENT_ID, scope: 'name email', redirectURI: `${window.location.origin}/`, usePopup: true })
        resolve(window.AppleID.auth)
      }
      script.onerror = () => {
        appleReady = null
        reject(new Error('Couldn’t load Apple sign-in. Check your connection and try again.'))
      }
      document.head.append(script)
    })
  }
  return appleReady
}
export async function signInWithApple() {
  const apple = await loadApple()
  let answer
  try {
    answer = await apple.signIn()
  } catch (err) {
    // Apple's popup reports closing as an error object, not an Error.
    if (err?.error === 'popup_closed_by_user' || err?.error === 'user_cancelled_authorize') throw Object.assign(new Error(''), { cancelled: true })
    throw new Error('Apple sign-in didn’t work. Please try again.')
  }
  const name = [answer.user?.name?.firstName, answer.user?.name?.lastName].filter(Boolean).join(' ')
  const data = await authFetch('POST', { appleToken: answer.authorization?.id_token, name, ref: storedReferral() })
  onEmailUser(data.user)
}

// Loads Google Identity Services once and resolves to `google.accounts.id`.
export function loadGoogle() {
  if (!googleReady) {
    googleReady = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true
      script.onload = () => {
        const id = window.google.accounts.id
        id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (response) => onCredential(response.credential),
          use_fedcm_for_button: true,
          use_fedcm_for_prompt: true,
        })
        resolve(id)
      }
      script.onerror = () => {
        googleReady = null // let a later render try again
        reject(new Error('Couldn’t load Google sign-in. Check your connection and try again.'))
      }
      document.head.append(script)
    })
  }
  return googleReady
}

// { user, ready, signIn, signOut, expire, error }. `user` is { id, email,
// name, picture, isAdmin } or null; `ready` is false until the server has answered.
export function useAuth() {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(!SIGN_IN_ENABLED)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!SIGN_IN_ENABLED) return
    authFetch('GET')
      .then((data) => {
        setUser(data.user ?? null)
        setEmailEnabled(Boolean(data.emailSignIn))
      })
      .catch(() => {}) // offline: stay signed out until the next load
      .finally(() => setReady(true))
  }, [])

  const signIn = useCallback(async (credential) => {
    setError('')
    try {
      // The link that brought them, counted if this is their first sign-in.
      const data = await authFetch('POST', { credential, ref: storedReferral() })
      setUser(data.user)
    } catch (err) {
      setError(err.message)
    }
  }, [])

  // Google's button calls back here, wherever it's rendered.
  useEffect(() => {
    onCredential = signIn
    onEmailUser = (signedIn) => {
      setError('')
      setUser(signedIn)
    }
  }, [signIn])

  const signOut = useCallback(async () => {
    setUser(null)
    loadGoogle()
      .then((id) => id.disableAutoSelect())
      .catch(() => {})
    await authFetch('DELETE').catch(() => {})
  }, [])

  // The server said the session is gone (expired, or signed out elsewhere).
  const expire = useCallback(() => setUser(null), [])

  return { user, ready, signIn, signOut, expire, error }
}

async function authFetch(method, body) {
  let res
  try {
    res = await fetch('/api/auth', {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    })
  } catch {
    throw new Error('Couldn’t reach StudyPack. Check your connection and try again.')
  }
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) throw Object.assign(new Error(data?.error || `Sign-in failed (${res.status}). Please try again.`), { sent: Boolean(data?.sent) })
  return data
}
