import { ArrowRight, Check, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { myClasses } from '../lib/classes.js'
import { checklist, readStart, saveStart, steps } from '../lib/gettingStarted.js'
import { Button } from './ui.jsx'

// What each step says, and where its button goes.
const STEPS = {
  pack: {
    title: 'Make your first study pack',
    how: 'Upload your lecture notes (PDF, slides or photos) and get a guide, flashcards and a quiz. No notes yet? Add a ready-made pack.',
    actions: [
      { label: 'Upload notes', to: 'upload' },
      { label: 'Browse packs', to: 'explore', ghost: true },
    ],
  },
  study: {
    title: 'Study for a few minutes',
    how: 'Open a pack, read a module, then try its flashcards or quiz. Every minute counts toward your streak.',
    actions: [{ label: 'Open my library', to: 'library' }],
  },
  solve: {
    title: 'Get your past questions solved',
    how: 'Snap a past paper and Neo solves it step by step, or search the bank for papers your coursemates shared.',
    actions: [{ label: 'Solve past questions', to: 'solve' }],
  },
  class: {
    title: 'Study with your class',
    how: 'Start a class and post the link in your class group, or join from a link. See who studies most each week.',
    actions: [{ label: 'Start a class', to: 'class' }],
  },
}

// "Get started" on the home screen for new students (src/lib/gettingStarted.js).
export default function GettingStarted({ signedIn, packs, xp, onNavigate, onUpload, className = '' }) {
  // Starts (and is saved) the first time a new student lands here.
  const [state, setState] = useState(() => {
    const saved = readStart()
    const { state: next } = checklist(saved, { signedIn, packs, xp })
    return next && next !== saved ? saveStart(next) : saved
  })
  const [inClass, setInClass] = useState(false)
  const { state: next, show } = checklist(state, { signedIn, packs, xp })

  useEffect(() => {
    if (!show) return
    let live = true
    myClasses()
      .then((list) => live && setInClass(list?.length > 0))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [show])

  if (!show) return null
  const list = steps({ packs, xp, solve: next?.solve, inClass })
  const done = list.filter((s) => s.done).length
  const current = list.find((s) => !s.done)
  const close = () => setState(saveStart({ ...next, hidden: true }))
  const go = (to) => (to === 'upload' ? onUpload() : onNavigate(to))

  return (
    <section aria-labelledby="get-started-heading" className={`card relative p-5 ${className}`}>
      <button
        type="button"
        onClick={close}
        aria-label="Close the get started list"
        className="absolute top-3 right-3 flex size-8 items-center justify-center rounded-full text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
      >
        <X className="size-4" aria-hidden />
      </button>
      <h2 id="get-started-heading" className="pr-8 text-lg font-bold text-stone-900">
        {current ? 'Get started with StudyPack' : 'You’re all set'}
      </h2>
      <p className="mt-0.5 text-sm text-stone-600">
        {current ? `${done} of ${list.length} done. About 5 minutes in all.` : 'You’ve tried everything StudyPack does. Good luck in your exams!'}
      </p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-stone-100" aria-hidden>
        <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${(done / list.length) * 100}%` }} />
      </div>
      <ol className="mt-4 space-y-3">
        {list.map((s, i) => {
          const step = STEPS[s.id]
          const isCurrent = s === current
          return (
            <li key={s.id} className="flex gap-3">
              <span
                className={`flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                  s.done ? 'bg-emerald-100 text-emerald-700' : isCurrent ? 'bg-brand-600 text-white' : 'bg-stone-100 text-stone-500'
                }`}
              >
                {s.done ? <Check className="size-4" strokeWidth={3} aria-label="Done" /> : i + 1}
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className={`font-semibold ${s.done ? 'text-stone-500 line-through decoration-stone-300' : 'text-stone-900'}`}>{step.title}</p>
                {isCurrent && (
                  <>
                    <p className="mt-1 text-sm leading-relaxed text-stone-600">{step.how}</p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {step.actions.map((a) => (
                        <Button key={a.to} size="sm" variant={a.ghost ? 'ghost' : 'primary'} onClick={() => go(a.to)}>
                          {a.label}
                          {!a.ghost && <ArrowRight className="size-4" aria-hidden />}
                        </Button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
