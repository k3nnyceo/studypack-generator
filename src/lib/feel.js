import { useEffect, useState } from 'react'

// Small touches of feel, from studying how polished mobile apps respond to a
// tap: a short buzz on phones that allow it (Android; iPhones don't let
// websites vibrate), a pop with a little splash on the button for a win, and
// the Lagos clock time something will be done by.

const PATTERNS = { tap: 8, success: [10, 50, 14], miss: 22 }

function reducedMotion() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

// A buzz: 'tap' (a light tick), 'success' (two quick taps) or 'miss' (one firmer one).
export function buzz(kind = 'tap') {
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
