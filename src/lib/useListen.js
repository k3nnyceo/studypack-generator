import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { canListen, moduleScript, pickVoice, savedRate, saveRate } from './listen.js'

// Listen mode for a study guide (src/lib/listen.js): `start(moduleIndex)`
// reads that module aloud with the device's voice, line by line, then carries
// on with the next module. Returns null where speech isn't available.
//
// Pausing cancels the speech and remembers the line (pause() itself is
// unreliable on Android), so Play starts that line again.
export function useListen(guide) {
  const supported = useMemo(() => canListen(), [])
  const scripts = useMemo(() => guide.modules.map((m, i) => moduleScript(m, i + 1)), [guide])
  const [state, setState] = useState(null) // { module, line, playing } | null
  const [rate, setRateState] = useState(savedRate)
  const rateRef = useRef(rate)
  const voice = useRef(null)
  const token = useRef(0)
  // Lines in a row that failed or "finished" at once: a device with no
  // working voice does that, and would otherwise race through the guide.
  const failures = useRef(0)

  useEffect(() => {
    if (!supported) return
    const choose = () => {
      voice.current = pickVoice(window.speechSynthesis.getVoices())
    }
    choose()
    window.speechSynthesis.addEventListener('voiceschanged', choose)
    const speaking = token
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', choose)
      speaking.current++
      window.speechSynthesis.cancel()
    }
  }, [supported])

  // While open, the Ask Neo button moves up out of the player's way.
  useEffect(() => {
    if (!state) return
    document.documentElement.dataset.listening = ''
    return () => delete document.documentElement.dataset.listening
  }, [state])

  const speak = useCallback(
    function speak(module, line, { scroll = false } = {}) {
      const synth = window.speechSynthesis
      const mine = ++token.current
      synth.cancel()
      if (module >= scripts.length) return setState((s) => s && { ...s, playing: false, finished: true })
      if (line >= scripts[module].length) return speak(module + 1, 0, { scroll: true })
      if (scroll) document.getElementById(`module-${module + 1}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      setState({ module, line, playing: true })
      const text = scripts[module][line].text
      const u = new SpeechSynthesisUtterance(text)
      let startedAt = 0
      const failed = () => {
        if (++failures.current < 3) return speak(module, line + 1)
        failures.current = 0
        setState({ module, line, playing: false, noVoice: true })
      }
      if (voice.current) {
        u.voice = voice.current
        u.lang = voice.current.lang
      } else u.lang = 'en-GB'
      u.rate = rateRef.current
      u.onstart = () => {
        startedAt = Date.now()
      }
      u.onend = () => {
        if (token.current !== mine) return
        // Real speech takes about 50 ms a character at the fastest speed.
        if (text.length > 30 && (!startedAt || Date.now() - startedAt < 250)) return failed()
        failures.current = 0
        speak(module, line + 1)
      }
      u.onerror = (e) => {
        if (token.current !== mine || e.error === 'interrupted' || e.error === 'canceled') return
        failed()
      }
      // Chrome sometimes drops a line spoken straight after cancel().
      setTimeout(() => {
        if (token.current === mine) synth.speak(u)
      }, 60)
    },
    [scripts],
  )

  if (!supported) return null

  const pause = () => {
    token.current++
    window.speechSynthesis.cancel()
    setState((s) => s && { ...s, playing: false })
  }
  const partStart = (module, line) => {
    const lines = scripts[module]
    let i = line
    while (i > 0 && lines[i - 1].part === lines[line].part) i--
    return i
  }

  return {
    state,
    rate,
    scripts,
    start: (module) => speak(module, 0, { scroll: true }),
    play: () => (state?.finished ? speak(0, 0, { scroll: true }) : state && speak(state.module, state.line)),
    pause,
    // Back: to the start of this part, or the part before if already there.
    back() {
      if (!state) return
      const { module, line } = state
      const start = partStart(module, line)
      if (line - start > 1) return speak(module, start)
      if (start > 0) return speak(module, partStart(module, start - 1))
      if (module > 0) return speak(module - 1, 0, { scroll: true })
      speak(0, 0)
    },
    // Forward: the next part (key points, definitions, an example…).
    forward() {
      if (!state) return
      const lines = scripts[state.module]
      const next = lines.findIndex((l, i) => i > state.line && l.part !== lines[state.line].part)
      if (next > 0) speak(state.module, next)
      else speak(state.module + 1, 0, { scroll: true })
    },
    setRate(next) {
      rateRef.current = next
      setRateState(next)
      saveRate(next)
      if (state?.playing) speak(state.module, state.line)
    },
    close() {
      token.current++
      window.speechSynthesis.cancel()
      setState(null)
    },
  }
}
