import { useEffect, useMemo, useState } from 'react'
import { fetchPaper } from './paperBank.js'
import { readSolved } from './pastQuestions.js'
import { readAll as readResults, RESULTS_KEY } from './quizResults.js'
import { PAPERS_KEY, readAllPapers } from './resume.js'
import { allWeakTopics, loadMissedPapers } from './weakTopics.js'

// The weak topics (src/lib/weakTopics.js), kept up to date: every one, most
// missed first. Used by the Today screen (src/components/WeakTopics.jsx) and
// the exam-eve card on home (src/components/HomeFeed.jsx).
export function useWeakTopics({ entries, online }) {
  const [progress, setProgress] = useState(readAllPapers)
  const [results, setResults] = useState(readResults)
  const [papers, setPapers] = useState({})

  // Marks and answers synced from another device arrive as a storage event.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === PAPERS_KEY) setProgress(readAllPapers())
      if (e.key === RESULTS_KEY) setResults(readResults())
    }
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

  return useMemo(() => allWeakTopics({ progress, papers, results, entries, limit: Infinity }), [progress, papers, results, entries])
}
