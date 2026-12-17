// Has Neo mark a written answer to a theory question (/api/ask with kind
// 'mark', server/marking.js). Resolves to { points, awarded, outOf, feedback,
// nextStep }. A refusal throws an Error with `status` (and `reason` for a plan
// limit), like asking about a pack.
export async function markWrittenAnswer(item, answer, { signal } = {}) {
  let res
  try {
    res = await fetch('/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'mark',
        question: item.question,
        modelAnswer: item.modelAnswer,
        markingPoints: item.markingPoints,
        marks: item.marks,
        answer,
      }),
      signal,
    })
  } catch (err) {
    if (err.name === 'AbortError') throw err
    throw new Error('Couldn’t reach StudyPack. Check your connection and try again.')
  }
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) {
    const err = new Error(data?.error || `Something went wrong (${res.status}). Please try again.`)
    err.status = res.status
    err.reason = data?.reason
    throw err
  }
  return data
}

// Marks shown without a pointless ".0": 5, 2.5.
export const formatMarks = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1))

// The shortest answer worth marking (server/marking.js refuses shorter ones).
export const MIN_ANSWER_CHARS = 20
