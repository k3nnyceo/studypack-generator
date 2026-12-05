// "Solve past questions" on the device: the paper's pages become pictures
// (a PDF page by page, or photos), Neo solves them as a job on the server
// (server/pastQuestions.js, through /api/study-guide with mode 'solve'), and
// solved papers are kept on this device:
//   studypack.solved.v1 = [{ id, savedAt, title, course, fileName, questions,
//   single?, bankId? }] (single: one snapped or typed question) (bankId: the paper's id in the past-paper bank, once shared or
//   saved from it, src/lib/paperBank.js)
// newest first. Each question is { number, question, marks, topic, steps,
// answer, tip }.
import { isImageFile, photos, scannedPdf } from './scanPages.js'

export const MAX_PAPER_PAGES = 12
const KEY = 'studypack.solved.v1'
const MAX_SAVED = 40
// Under the server's limit for one request (server/studyGuideHandler.js).
const MAX_TOTAL_BYTES = 3.2 * 1024 * 1024
const POLL_MS = 2500
const GIVE_UP_MS = 6 * 60 * 1000

// The pages of a paper from the files picked: one PDF, or photos.
export async function paperPages(files, { onProgress } = {}) {
  const list = [...files]
  const pdf = list.find((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name))
  const pictures = list.filter(isImageFile)
  if (!pdf && pictures.length === 0) throw new Error('Choose a PDF of the paper, or photos of its pages.')
  const scan = pdf ? await scannedPdf(pdf) : photos(pictures)
  try {
    if (scan.pageCount > MAX_PAPER_PAGES) throw new Error(`That's ${scan.pageCount} pages. Send up to ${MAX_PAPER_PAGES} at a time: split the paper, or photograph fewer pages.`)
    const images = []
    let total = 0
    for (let i = 1; i <= scan.pageCount; i++) {
      onProgress?.({ done: i - 1, total: scan.pageCount })
      const page = await scan.getPage(i)
      total += (page.data.length * 3) / 4
      if (total > MAX_TOTAL_BYTES) throw new Error('These pages are too large to send together. Try fewer pages, or smaller photos.')
      images.push({ ref: i, unit: 'Page', ...page })
    }
    return { fileName: scan.fileName, images }
  } finally {
    Promise.resolve()
      .then(() => scan.close())
      .catch(() => {})
  }
}

async function call(url, options) {
  let res
  try {
    res = await fetch(url, options)
  } catch (err) {
    if (err.name === 'AbortError') throw err
    throw Object.assign(new Error('Couldn’t reach StudyPack. Check your connection and try again.'), { retry: true })
  }
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) {
    throw Object.assign(new Error(data?.error || `Something went wrong (${res.status}). Please try again.`), {
      status: res.status,
      reason: data?.reason,
      resetsAt: data?.resetsAt,
      retry: res.status >= 500,
    })
  }
  return data
}

// A paper being solved, so a reload (or a phone unloading the page) picks it
// back up: { jobId, fileName, pages, single?, startedAt }.
const PENDING_KEY = 'studypack.solving.v1'
export function pendingSolve(storage = globalThis.localStorage) {
  try {
    const job = JSON.parse(storage?.getItem(PENDING_KEY) ?? 'null')
    return job?.jobId && Date.now() - job.startedAt < GIVE_UP_MS ? job : null
  } catch {
    return null
  }
}
const setPending = (job) => {
  try {
    if (job) localStorage.setItem(PENDING_KEY, JSON.stringify(job))
    else localStorage.removeItem(PENDING_KEY)
  } catch {
    // Storage blocked: a reload loses the job.
  }
}

const pause = (signal) =>
  new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, POLL_MS)
    signal?.addEventListener('abort', onAbort, { once: true })
  })

// Solves a paper. Resolves to the solved paper; aborting `signal` cancels it.
export async function solvePaper({ fileName, images, signal }) {
  const { jobId } = await call('/api/study-guide', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'solve', fileName, images }),
    signal,
  })
  const job = { jobId, fileName, pages: images.length, startedAt: Date.now() }
  setPending(job)
  return waitForSolve(job, { signal })
}

// Solves one question: a photo (`image`, from paperPages), or `text` typed
// out; `focus` names which question if the photo shows several.
export async function solveQuestion({ image, text = '', focus = '', signal }) {
  const { jobId } = await call('/api/study-guide', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'solve', single: true, images: image ? [image] : [], text, focus }),
    signal,
  })
  const job = { jobId, fileName: '', pages: image ? 1 : 0, single: true, startedAt: Date.now() }
  setPending(job)
  return waitForSolve(job, { signal })
}

// Waits for a paper being solved (from solvePaper, or pendingSolve()).
export async function waitForSolve({ jobId, startedAt }, { signal } = {}) {
  const url = `/api/study-guide?job=${encodeURIComponent(jobId)}`
  const started = startedAt
  try {
    for (;;) {
      await pause(signal)
      let job = null
      try {
        job = await call(url, { cache: 'no-store', signal })
      } catch (err) {
        if (!err.retry) throw err
      }
      if (job?.status === 'done' && job.guide?.kind === 'solutions') {
        setPending(null)
        return job.guide
      }
      if (job?.status === 'error' || job?.status === 'cancelled') throw new Error(job.error || 'Solving was stopped. Please try again.')
      if (Date.now() - started > GIVE_UP_MS) throw new Error('This is taking much longer than usual. Please try again.')
    }
  } catch (err) {
    // Leaving the screen (abort('leaving')) only stops waiting: the job keeps
    // going and is picked up when the screen opens again. Cancel stops it.
    const leaving = err.name === 'AbortError' && signal?.reason === 'leaving'
    if (err.name === 'AbortError' && !leaving) fetch(url, { method: 'DELETE', keepalive: true }).catch(() => {})
    if (!leaving) setPending(null)
    throw err
  }
}

export function readSolved(storage = globalThis.localStorage) {
  try {
    const list = JSON.parse(storage?.getItem(KEY) ?? '[]')
    return Array.isArray(list) ? list.filter((p) => p && Array.isArray(p.questions)) : []
  } catch {
    return []
  }
}

function writeSolved(list, storage = globalThis.localStorage) {
  try {
    storage?.setItem(KEY, JSON.stringify(list.slice(0, MAX_SAVED)))
  } catch {
    // Storage full: the newest paper stays on screen for this visit.
  }
  return list.slice(0, MAX_SAVED)
}

export const saveSolved = (paper, storage) =>
  writeSolved([{ ...paper, id: `p${Date.now().toString(36)}`, savedAt: Date.now() }, ...readSolved(storage)], storage)
export const updateSolved = (id, patch, storage) => writeSolved(readSolved(storage).map((p) => (p.id === id ? { ...p, ...patch } : p)), storage)
export const removeSolved = (id, storage) => writeSolved(readSolved(storage).filter((p) => p.id !== id), storage)

// The pack in the student's library that best covers a question, to revise
// it from: the one sharing the most words with its topic and question.
const STOP = new Set('about above after also and are because been before between both but can could does each find from have into its more most must not only other over same should show some such than that the their them then there these they this those through under using what when where which while will with would your state given calculate determine explain define write'.split(' '))
const words = (text) => new Set(((text ?? '').toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => !STOP.has(w)).map((w) => (w.length > 5 ? w.replace(/(ings?|ions?|ies|es|s|ed)$/, '') : w)))

export function packToRevise(question, entries) {
  const topic = words(question.topic)
  const all = new Set([...topic, ...words(question.question)])
  let best = null
  for (const entry of entries) {
    const text = [entry.title, entry.topic, entry.course, ...(entry.guide?.modules ?? []).map((m) => m.title)].join(' ').toLowerCase()
    let score = 0
    for (const w of all) if (text.includes(w)) score += topic.has(w) ? 2 : 1
    if (score >= 2 && (!best || score > best.score)) best = { entry, score }
  }
  return best?.entry ?? null
}
