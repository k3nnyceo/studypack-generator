import { BookOpen, RotateCcw, Target } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { fetchPaper } from '../lib/paperBank.js'
import { readSolved } from '../lib/pastQuestions.js'
import { PAPERS_KEY, readAllPapers } from '../lib/resume.js'
import { loadMissedPapers, weakTopics } from '../lib/weakTopics.js'

// "Your weak topics" on the Today screen: what the student marked "Missed it"
// in past papers, by topic, with the paper to try again and a pack to revise
// from. Hidden until something has been missed.
export default function WeakTopics({ entries, online, onOpenPack, onOpenPaper }) {
  const [progress, setProgress] = useState(readAllPapers)
  const [papers, setPapers] = useState({})

  // Marks synced from another device arrive as a storage event.
  useEffect(() => {
    const onStorage = (e) => e.key === PAPERS_KEY && setProgress(readAllPapers())
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const wanted = Object.entries(progress)
    .filter(([, r]) => Array.isArray(r?.missed) && r.missed.length)
    .map(([key]) => key)
    .sort()
    .join('|')
  useEffect(() => {
    if (!wanted) return
    let live = true
    loadMissedPapers(progress, { ownPapers: readSolved(), fetchPaper: online ? fetchPaper : null }).then((found) => live && setPapers(found))
    return () => {
      live = false
    }
    // Only when the set of papers with misses changes, not on every mark.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, online])

  const topics = useMemo(() => weakTopics({ progress, papers, entries }), [progress, papers, entries])
  if (!topics.length) return null
  const most = topics[0].missed

  return (
    <section className="card p-6" aria-labelledby="weak-topics">
      <h2 id="weak-topics" className="flex items-center gap-2 text-sm font-semibold tracking-[0.08em] text-stone-500 uppercase">
        <Target className="size-4 text-rose-500" aria-hidden />
        Your weak topics
      </h2>
      <p className="mt-1 text-sm text-stone-500">From the past-paper answers you marked “Missed it”.</p>
      <ul className="mt-4 space-y-3">
        {topics.map((t) => {
          const [source, id] = t.paperKey.split(/:(.*)/s)
          return (
            <li key={t.id} className="rounded-2xl bg-stone-50 p-3 ring-1 ring-stone-200/70">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-stone-900">{t.topic}</p>
                  <p className="text-sm text-stone-500">
                    {t.course ? `${t.course} · ` : ''}missed {t.missed === 1 ? 'once' : `${t.missed} times`}
                  </p>
                </div>
                <span className="mt-1.5 h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-stone-200" aria-hidden>
                  <span className="block h-full rounded-full bg-rose-500" style={{ width: `${(t.missed / most) * 100}%` }} />
                </span>
              </div>
              <div className={`mt-3 grid gap-2 ${t.pack ? 'grid-cols-2' : 'grid-cols-1'}`}>
                {t.pack && (
                  <TopicAction icon={BookOpen} onClick={() => onOpenPack(t.pack)}>
                    Revise it
                  </TopicAction>
                )}
                <TopicAction icon={RotateCcw} onClick={() => onOpenPaper(source === 'own' ? t.paperKey : id)}>
                  Try the paper again
                </TopicAction>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function TopicAction({ icon: Icon, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-white px-3 text-sm font-semibold text-stone-800 ring-1 ring-stone-200 transition hover:bg-brand-50 hover:text-brand-700"
    >
      <Icon className="size-4" aria-hidden />
      {children}
    </button>
  )
}
