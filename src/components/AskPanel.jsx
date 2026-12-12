import { ArrowUp, Sparkles, Square, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { askAboutPack } from '../lib/ask.js'
import { buildAskContext, buildLibraryContext, withPackNames } from '../lib/askContext.js'
import { formatResetTime } from '../lib/billing.js'
import { unitOf } from '../lib/sourceRefs.js'
import NeoAvatar from './NeoAvatar.jsx'
import SignIn from './SignIn.jsx'
import { AnswerText } from './NeoAnswer.jsx'
import { Button } from './ui.jsx'

const MAX_SAVED = 30
const storageKey = (packKey) => `studypack.ask.v1.${packKey}`

// "Ask Neo": a chat with Neo, StudyPack's tutor, about the open pack's lecture (server/ask.js).
// Answers come from the lecture's notes on this device and cite their pages,
// which open in the source viewer; without the notes, from the pack itself.
// A side panel on wide screens, a bottom sheet on phones. The conversation
// is kept per pack on this device.
// `initialQuestion` ({ text, nonce }), from Progress, fills in the box.
//
// With `library` ({ entries, onOpenPack }) instead of a pack, it's "Ask your
// library": answers come from the packs that best match each question and
// cite them as [[Pack N]], shown as chips that open the pack. Each answer
// keeps which pack each number meant (`packs`), since that changes per question.
export default function AskPanel({ guide, source, packKey, library, initialQuestion, signedIn, authReady, online, canUpgrade, onOpenSource, onOpenPlans, onClose }) {
  const [messages, setMessages] = useState(() => load(packKey))
  const [draft, setDraft] = useState(initialQuestion?.text ?? '')
  const [prefilled, setPrefilled] = useState(initialQuestion?.nonce)
  // Already open when Progress asks: fill the box (during render, not in an effect).
  if (initialQuestion && initialQuestion.nonce !== prefilled) {
    setPrefilled(initialQuestion.nonce)
    setDraft(initialQuestion.text)
  }
  const [busy, setBusy] = useState(false)
  const abort = useRef(null)
  const list = useRef(null)
  const input = useRef(null)

  useEffect(() => save(packKey, messages), [packKey, messages])
  useEffect(() => input.current?.focus({ preventScroll: true }), [])
  useEffect(() => () => abort.current?.abort(), [])
  // Follow the answer as it's written.
  useEffect(() => {
    const el = list.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages])
  // Escape closes the chat, unless the source viewer is open on top of it.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !document.querySelector('[role=dialog][aria-label^="Source:"]')) onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  async function send(text) {
    const question = text.trim()
    if (!question || busy) return
    const history = messages
      .filter((m) => !m.error && m.text)
      .map(({ role, text, packs }) => ({ role, text: library ? withPackNames(text, packs, library.entries) : text }))
    const built = library ? buildLibraryContext({ entries: library.entries, question, history }) : buildAskContext({ source, guide, question, history })
    if (!built) return
    setDraft('')
    setBusy(true)
    setMessages((m) => [...m, { role: 'user', text: question }, { role: 'assistant', text: '', pending: true, packs: built.packs }])
    const update = (fn) => setMessages((m) => [...m.slice(0, -1), fn(m.at(-1))])
    abort.current = new AbortController()
    try {
      await askAboutPack({
        question,
        history,
        context: built.context,
        kind: built.kind,
        title: library ? 'Your library' : guide.title,
        signal: abort.current.signal,
        onText: (piece) => update((last) => ({ ...last, text: last.text + piece })),
      })
      update((last) => ({ role: 'assistant', text: last.text, packs: last.packs }))
    } catch (err) {
      if (err.name === 'AbortError') update((last) => ({ role: 'assistant', text: last.text || '(Stopped.)', packs: last.packs }))
      else update((last) => ({ role: 'assistant', text: last.text, packs: last.packs, error: { message: err.message, reason: err.reason, resetsAt: err.resetsAt } }))
    } finally {
      setBusy(false)
      abort.current = null
      input.current?.focus({ preventScroll: true })
    }
  }

  const suggestions = library
    ? [
        'What should I revise first for my exams?',
        'Which topics connect across my courses?',
        `Quiz me on ${library.entries[0]?.title ?? 'my newest pack'}`,
        'Make me a one-page summary of my key formulas',
      ]
    : [
        `Explain “${guide.modules[0]?.title}” simply`,
        'What’s most likely to come up in the exam?',
        `Quiz me on ${guide.modules[1]?.title ?? guide.modules[0]?.title}`,
        'Help me remember the key terms',
      ]
  const name = 'Neo'
  const fromNotes = Boolean(source?.sections?.length)

  return (
    <aside
      role="dialog"
      aria-label={library ? 'Ask Neo about your library' : 'Ask Neo about this pack'}
      className="animate-sheet-up fixed inset-x-0 bottom-0 z-40 flex h-[82dvh] flex-col overflow-hidden rounded-t-3xl bg-white shadow-elevated ring-1 ring-stone-200 lg:top-[var(--header-h,4.25rem)] lg:right-0 lg:bottom-0 lg:left-auto lg:h-auto lg:w-[26rem] lg:rounded-none lg:rounded-tl-3xl"
    >
      <header className="flex shrink-0 items-center gap-3 border-b border-stone-100 px-4 py-3">
        <NeoAvatar className="size-9 text-base" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-stone-900">
            {name} <span className="font-medium text-stone-500">· your study tutor</span>
          </p>
          <p className="truncate text-xs text-stone-500">
            {library ? `Across your ${library.entries.length} study pack${library.entries.length === 1 ? '' : 's'}` : guide.title}
          </p>
        </div>
        {messages.length > 0 && !busy && (
          <button
            type="button"
            onClick={() => setMessages([])}
            className="flex size-9 items-center justify-center rounded-lg text-stone-500 transition hover:bg-stone-100 hover:text-stone-800"
            aria-label="Clear chat"
            title="Clear chat"
          >
            <Trash2 className="size-4" strokeWidth={2.25} aria-hidden />
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="flex size-9 items-center justify-center rounded-lg text-stone-500 transition hover:bg-stone-100 hover:text-stone-800"
          aria-label="Close chat"
        >
          <X className="size-5" strokeWidth={2.25} aria-hidden />
        </button>
      </header>

      <div ref={list} className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4" aria-live="polite">
        {messages.length === 0 && (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5">
              <NeoAvatar className="mt-0.5 size-7 text-xs" />
              <div className="rounded-2xl rounded-tl-md bg-stone-100 px-3.5 py-2.5 text-sm leading-relaxed text-stone-700">
                <p className="font-semibold text-stone-900">Hi, I’m Neo 👋</p>
                <p className="mt-1">
                  {library
                    ? 'I’ve read all your study packs. Ask me what to revise, how topics connect, or for a quick quiz, and I’ll show you which pack each answer comes from.'
                    : fromNotes
                      ? `I’ve read this lecture. Ask me about anything you didn’t get, and I’ll point you to the exact ${unitOf(source).toLowerCase()} in your notes.`
                      : 'I’ve read this study pack. Ask me about anything you didn’t get, for a worked example, or what to revise.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={!signedIn || !online}
                  onClick={() => send(s)}
                  className="rounded-full bg-brand-50 px-3 py-1.5 text-left text-sm font-medium text-brand-800 ring-1 ring-brand-100 transition hover:bg-brand-100 disabled:opacity-50"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) =>
          m.role === 'user' ? (
            <p key={i} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-brand-600 px-3.5 py-2 text-sm whitespace-pre-wrap text-white">
              {m.text}
            </p>
          ) : (
            <div key={i} className="max-w-[95%] text-sm leading-relaxed text-stone-800">
              <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-stone-500">
                <NeoAvatar className="size-5 text-[10px]" />
                Neo
              </p>
              {m.text ? <AnswerText text={m.text} source={source} onOpenSource={onOpenSource} packs={m.packs} library={library} /> : m.pending && <Thinking />}
              {m.error && (
                <div className="mt-2 rounded-xl bg-amber-50 p-3 text-amber-900 ring-1 ring-amber-200" role="alert">
                  <p>
                    {m.error.message}
                    {m.error.resetsAt && ` It refills at ${formatResetTime(m.error.resetsAt)}.`}
                  </p>
                  {m.error.reason && canUpgrade && (
                    <Button size="sm" variant="primary" icon={Sparkles} onClick={onOpenPlans} className="mt-2">
                      See plans
                    </Button>
                  )}
                </div>
              )}
            </div>
          ),
        )}
      </div>

      <div className="shrink-0 border-t border-stone-100 p-3">
        {!signedIn ? (
          <div className="space-y-2 px-1 pb-1">
            <p className="text-sm font-semibold text-stone-800">Sign in to chat with Neo</p>
            <div className="min-h-10">{authReady && <SignIn text="continue_with" />}</div>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              send(draft)
            }}
            className="flex items-end gap-2 rounded-2xl bg-stone-50 p-1.5 ring-1 ring-stone-200 focus-within:ring-2 focus-within:ring-brand-400"
          >
            <textarea
              ref={input}
              value={draft}
              rows={1}
              maxLength={1000}
              onChange={(e) => {
                setDraft(e.target.value)
                e.target.style.height = 'auto'
                e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  send(draft)
                }
              }}
              placeholder={online ? (library ? 'Ask Neo about any of your packs…' : 'Ask Neo about this lecture…') : 'You’re offline'}
              disabled={!online}
              aria-label="Your question"
              className="max-h-36 min-h-10 flex-1 resize-none bg-transparent px-2.5 py-2 text-base outline-none placeholder:text-stone-400 sm:text-sm"
            />
            {busy ? (
              <button
                type="button"
                onClick={() => abort.current?.abort()}
                className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-stone-800 text-white"
                aria-label="Stop"
              >
                <Square className="size-4" fill="currentColor" aria-hidden />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!draft.trim() || !online}
                className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white transition hover:bg-brand-700 disabled:opacity-40"
                aria-label="Ask"
              >
                <ArrowUp className="size-5" strokeWidth={2.5} aria-hidden />
              </button>
            )}
          </form>
        )}
        <p className="mt-2 px-1 text-[11px] leading-snug text-stone-400">Each answer uses a little of your plan’s allowance. Check important facts against your notes.</p>
      </div>
    </aside>
  )
}

function Thinking() {
  return (
    <span className="inline-flex items-center gap-2 py-1 text-xs text-stone-500" aria-label="Writing an answer">
      <span className="inline-flex gap-1">
        {[0, 1, 2].map((i) => (
          <span key={i} className="size-1.5 animate-pulse rounded-full bg-brand-400" style={{ animationDelay: `${i * 150}ms` }} />
        ))}
      </span>
      Neo is thinking…
    </span>
  )
}


function load(packKey) {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(packKey)) ?? '[]')
    return Array.isArray(saved) ? saved.filter((m) => m && !m.pending && (m.role === 'user' || m.role === 'assistant')) : []
  } catch {
    return []
  }
}

function save(packKey, messages) {
  try {
    const done = messages.filter((m) => !m.pending).slice(-MAX_SAVED)
    if (done.length) localStorage.setItem(storageKey(packKey), JSON.stringify(done))
    else localStorage.removeItem(storageKey(packKey))
  } catch {
    // Storage full or blocked: the chat just isn't kept.
  }
}
