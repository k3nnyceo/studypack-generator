import { Loader2, MessageCircle, Sparkles } from 'lucide-react'
import { useContext, useEffect, useRef, useState } from 'react'
import { askAboutPack } from '../lib/ask.js'
import { buildAskContext } from '../lib/askContext.js'
import { formatResetTime } from '../lib/billing.js'
import { SourceContext } from '../lib/sourceContext.js'
import { mistakeQuestion } from '../lib/whyWrong.js'
import NeoAvatar from './NeoAvatar.jsx'
import { AnswerText } from './NeoAnswer.jsx'
import SignIn from './SignIn.jsx'
import { Button } from './ui.jsx'

// Explanations already written this visit, so going back to a question
// doesn't ask (or charge) again: "<question id>|<chosen option>" -> text.
const written = new Map()

// "Why was I wrong?" under a wrong quiz answer: Neo explains the mistake from
// the lecture's notes (server/ask.js), citing pages that open in the source
// viewer. `neo` is { guide, signedIn, authReady, online, canUpgrade,
// onOpenPlans, onAskMore(text) } from the app.
export default function WhyWrong({ question, answer, neo }) {
  const { source, open } = useContext(SourceContext)
  const key = `${question.id}|${answer.selected}`
  const [text, setText] = useState(() => written.get(key) ?? '')
  const [state, setState] = useState(() => (written.has(key) ? 'done' : 'idle')) // idle | asking | done | sign-in
  const [error, setError] = useState(null)
  const abort = useRef(null)
  useEffect(() => () => abort.current?.abort(), [])

  async function ask() {
    if (!neo.signedIn) return setState('sign-in')
    const prompt = mistakeQuestion(question, answer, source)
    const built = buildAskContext({ source, guide: neo.guide, question: prompt })
    if (!built) return
    setError(null)
    setText('')
    setState('asking')
    abort.current = new AbortController()
    try {
      const full = await askAboutPack({
        question: prompt,
        history: [],
        context: built.context,
        kind: built.kind,
        title: neo.guide?.title ?? '',
        signal: abort.current.signal,
        onText: (piece) => setText((t) => t + piece),
      })
      written.set(key, full)
      setState('done')
    } catch (err) {
      if (err.name === 'AbortError') return
      setError({ message: err.message, reason: err.reason, resetsAt: err.resetsAt })
      setState('idle')
    }
  }

  if (state === 'idle') {
    return (
      <div className="mt-4 pl-7">
        <button
          type="button"
          onClick={ask}
          disabled={!neo.online}
          className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-2 text-sm font-semibold text-brand-700 ring-1 ring-brand-200 transition hover:bg-brand-50 active:scale-95 disabled:opacity-50"
        >
          <NeoAvatar className="size-5 text-[10px]" />
          Why was I wrong?
        </button>
        {!neo.online && <p className="mt-2 text-xs text-stone-500">Connect to ask Neo.</p>}
        {error && (
          <div className="mt-2 text-sm text-rose-900" role="alert">
            <p>
              {error.message}
              {error.resetsAt && ` It refills at ${formatResetTime(error.resetsAt)}.`}
            </p>
            {error.reason && neo.canUpgrade && (
              <Button size="sm" variant="primary" icon={Sparkles} onClick={neo.onOpenPlans} className="mt-2">
                See plans
              </Button>
            )}
          </div>
        )}
      </div>
    )
  }

  if (state === 'sign-in') {
    return (
      <div className="mt-4 space-y-2 rounded-xl bg-white p-4 text-stone-700 ring-1 ring-stone-200">
        <p className="font-semibold text-stone-900">Sign in and Neo will explain your mistake</p>
        <div className="min-h-10">{neo.authReady && <SignIn text="continue_with" />}</div>
      </div>
    )
  }

  return (
    <div className="-mx-2 mt-4 rounded-xl bg-white p-3.5 text-[15px] leading-relaxed text-stone-800 ring-1 ring-brand-200 sm:mx-0 sm:p-4" aria-live="polite">
      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-stone-500">
        <NeoAvatar className="size-5 text-[10px]" />
        Neo
        {state === 'asking' && <Loader2 className="size-3.5 animate-spin" aria-label="Writing" />}
      </p>
      {text ? <AnswerText text={text} source={source} onOpenSource={open} /> : <p className="text-sm text-stone-500">Reading your notes…</p>}
      {state === 'done' && neo.onAskMore && (
        <button
          type="button"
          onClick={() => neo.onAskMore(`About the quiz question “${question.question}”: `)}
          className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline"
        >
          <MessageCircle className="size-4" aria-hidden />
          Still confused? Ask Neo
        </button>
      )}
    </div>
  )
}
