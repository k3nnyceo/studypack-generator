import { useEffect, useState } from 'react'

// Small touches of feel, from studying how polished mobile apps respond to a
// tap: a short buzz on phones that allow it (Android; iPhones don't let
// websites vibrate), a pop with a little splash on the button for a win, and
// the Lagos clock time something will be done by.

const PATTERNS = { tap: 8, success: [10, 50, 14], miss: 22 }

// The student's choice on the Me screen (src/components/FeelSettings.jsx),
// kept on this device: studypack.feel.v1 = { buzz: bool, motion: bool }.
// Both are on unless turned off; the phone's own "reduce motion" still wins.
const KEY = 'studypack.feel.v1'
const DEFAULT = { buzz: true, motion: true }

export function readFeel(storage = globalThis.localStorage) {
  try {
    const s = JSON.parse(storage?.getItem(KEY) ?? 'null')
    return { buzz: s?.buzz !== false, motion: s?.motion !== false }
  } catch {
    return DEFAULT
  }
}

export function writeFeel(feel, storage = globalThis.localStorage) {
  const next = { buzz: feel.buzz !== false, motion: feel.motion !== false }
  try {
    storage?.setItem(KEY, JSON.stringify(next))
  } catch {
    // Private mode or storage full: the choice lasts until the page closes.
  }
  applyFeel(next)
  return next
}

// Animations off: html[data-calm] turns off the CSS animations (src/index.css).
export function applyFeel(feel = readFeel(), root = globalThis.document?.documentElement) {
  if (!root) return
  if (feel.motion) root.removeAttribute('data-calm')
  else root.setAttribute('data-calm', '')
}

function reducedMotion() {
  if (!readFeel().motion) return true
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

// A buzz: 'tap' (a light tick), 'success' (two quick taps) or 'miss' (one firmer one).
// `force` plays it even when vibration is off (not used for wins and misses).
export function buzz(kind = 'tap', { force = false } = {}) {
  if (!force && !readFeel().buzz) return
  try {
    navigator.vibrate?.(PATTERNS[kind] ?? PATTERNS.tap)
  } catch {
    // Not allowed here: the tap just has no buzz.
  }
}

// The button bounces, and (unless `burst` is false) eight short lines splash
// out around it in `color`. Skipped when the phone asks for less motion.
export function pop(el, { color = '#10b981', burst = true } = {}) {
  if (!el || reducedMotion()) return
  // Web Animations, not a class: React re-renders the button's class list as it changes state.
  el.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(0.94)', offset: 0.3 }, { transform: 'scale(1.04)', offset: 0.65 }, { transform: 'scale(1)' }], {
    duration: 420,
    easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  })
  if (!burst) return
  const box = el.getBoundingClientRect()
  const splash = document.createElement('span')
  splash.className = 'pop-splash'
  splash.setAttribute('aria-hidden', 'true')
  splash.style.cssText = `left:${box.left + box.width / 2}px;top:${box.top + box.height / 2}px;color:${color}`
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4
    const ray = document.createElement('i')
    ray.style.setProperty('--x', `${Math.sin(angle) * (box.width / 2 + 7)}px`)
    ray.style.setProperty('--y', `${-Math.cos(angle) * (box.height / 2 + 7)}px`)
    ray.style.setProperty('--a', `${i * 45}deg`)
    splash.append(ray)
  }
  document.body.append(splash)
  setTimeout(() => splash.remove(), 650)
}

const clockTime = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Lagos' })

// "5:10 PM": the Lagos time `ms` from `now`.
export function doneBy(ms, now = Date.now()) {
  return clockTime.format(new Date(now + Math.max(0, ms)))
}

// The current time, updated every `every` ms, so a "done by" time stays right
// while a screen is left open.
export function useNow(every = 30_000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), every)
    return () => clearInterval(id)
  }, [every])
  return now
}
