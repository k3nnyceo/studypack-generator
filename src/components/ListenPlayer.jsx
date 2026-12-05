import { FastForward, Pause, Play, Rewind, X } from 'lucide-react'
import { RATES } from '../lib/listen.js'

// The player bar while listening: what's being read, and the controls.
export default function ListenPlayer({ listen, guide }) {
  const { state, rate, scripts } = listen
  if (!state) return null
  const line = scripts[state.module]?.[state.line]
  const module = guide.modules[state.module]
  const nextRate = RATES[(RATES.indexOf(rate) + 1) % RATES.length]
  const control = 'flex size-10 items-center justify-center rounded-full text-stone-600 transition hover:bg-stone-100 active:scale-95'

  return (
    <div
      role="region"
      aria-label="Listen mode"
      className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-xl rounded-2xl bg-white/95 p-3 shadow-elevated ring-1 ring-stone-200 backdrop-blur md:bottom-4"
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-brand-700">
            {state.finished ? 'Finished' : `Module ${state.module + 1} of ${guide.modules.length} · ${line?.part ?? ''}`}
            <span className="font-normal text-stone-500"> · {module?.title}</span>
          </p>
          {state.noVoice ? (
            <p className="mt-0.5 text-sm leading-snug text-amber-800" role="alert">
              Your device couldn’t read this aloud. Check that a voice is installed: on Android, Settings → Accessibility → Text-to-speech; on iPhone, Settings → Accessibility → Spoken Content.
            </p>
          ) : (
            <p className="mt-0.5 line-clamp-2 text-sm leading-snug text-stone-800" aria-live="off">
              {state.finished ? 'You’ve listened to the whole study guide.' : line?.text}
            </p>
          )}
        </div>
        <button type="button" onClick={listen.close} className={`${control} -mt-1 -mr-1 size-8`} aria-label="Stop listening">
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <div className="mt-2 flex items-center justify-center gap-2">
        <button type="button" onClick={listen.back} className={control} aria-label="Back">
          <Rewind className="size-5" aria-hidden />
        </button>
        <button
          type="button"
          onClick={state.playing ? listen.pause : listen.play}
          className="flex size-12 items-center justify-center rounded-full bg-brand-600 text-white shadow-card transition hover:bg-brand-700 active:scale-95"
          aria-label={state.playing ? 'Pause' : state.finished ? 'Listen again' : 'Play'}
        >
          {state.playing ? <Pause className="size-5" fill="currentColor" aria-hidden /> : <Play className="size-5 translate-x-px" fill="currentColor" aria-hidden />}
        </button>
        <button type="button" onClick={listen.forward} className={control} aria-label="Skip ahead">
          <FastForward className="size-5" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => listen.setRate(nextRate)}
          className="ml-2 h-8 min-w-12 rounded-full bg-stone-100 px-2.5 text-sm font-bold text-stone-700 tabular-nums transition hover:bg-stone-200"
          aria-label={`Speed ${rate}×, change to ${nextRate}×`}
        >
          {rate}×
        </button>
      </div>
    </div>
  )
}
