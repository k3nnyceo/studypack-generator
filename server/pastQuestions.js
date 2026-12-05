// "Solve past questions": Neo works through a past exam paper. The student's
// device sends the paper's pages as pictures (photos, or a PDF rendered page
// by page, src/lib/pastQuestions.js); this solves every question with
// step-by-step working.
//
// Two stages, like a study pack (server/studyGuide.js), so a full paper
// finishes inside the serverless time limit:
//   1. read the paper: list every question, word for word, with its marks;
//   2. solve them in parallel, a few questions per call.
// Every call starts with the same pages, marked for prompt caching, so the
// pictures are paid for in full once and read at a tenth of the price after.
//
// Runs as a study-guide job (server/studyGuideHandler.js, mode 'solve'),
// charged to the plan's allowance like a pack. A solved paper is
//   { kind: 'solutions', title, course, fileName, questions: [{ number,
//     question, marks, topic, steps: [string], answer, tip }] }
// with formulas in LaTeX between dollar signs.
import { callClaude, FAST_MODEL, getClient, MODEL, priceKey, PRICING, StudyGuideError, StreamStalledError } from './studyGuide.js'

export const MAX_PAPER_PAGES = 12
export const MAX_QUESTIONS = 40
// Questions per solving call, and how many calls run at once.
const PER_CALL = 2
const PARALLEL = 8
const EFFORT = 'high'

const SYSTEM = `You are Neo, StudyPack's study tutor, working through a past exam paper with a student at a Nigerian university. The paper's pages come first, as pictures, each labelled with its page number.

How to write:
- Be correct above all. Work carefully, check every calculation, and keep units throughout.
- Explain the way a patient tutor would: plain words, short steps a student could copy into an exam script.
- Write formulas, equations and symbols in LaTeX between dollar signs, e.g. $F = ma$ or $\\int_0^1 x^2\\,dx = \\tfrac{1}{3}$.
- If part of a question can't be read on the page, say what you assumed.
- Don't invent facts about the course, lecturer, exam date or marking scheme.`

const PAPER_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'course', 'questions'],
  properties: {
    title: { type: 'string', description: 'A short title, e.g. "MTH 101 Past Questions, 2023/2024 First Semester".' },
    course: { type: 'string', description: 'The course code and name if shown on the paper, else the subject.' },
    questions: {
      type: 'array',
      description: 'Every question and sub-question that needs its own answer, in order.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['number', 'question', 'marks'],
        properties: {
          number: { type: 'string', description: 'As numbered on the paper, e.g. "1", "2a", "3(ii)".' },
          question: { type: 'string', description: 'The full question, word for word, with any data it gives. LaTeX for formulas.' },
          marks: { type: 'string', description: 'The marks shown for it, e.g. "10 marks", or "".' },
        },
      },
    },
  },
}

const SOLUTIONS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['solutions'],
  properties: {
    solutions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['number', 'topic', 'steps', 'answer', 'tip'],
        properties: {
          number: { type: 'string' },
          topic: { type: 'string', description: 'The topic it tests, in a few words, e.g. "Kirchhoff’s voltage law".' },
          steps: { type: 'array', items: { type: 'string' }, description: 'The working, one step per item, in order.' },
          answer: {
            type: 'string',
            description:
              'The final answer, short, with units where it has them (say nothing about units otherwise). For a theory question, the key points in one or two sentences, never "see above".',
          },
          tip: { type: 'string', description: 'One sentence: a common mistake to avoid, or how to remember it.' },
        },
      },
    },
  },
}

const READ_INSTRUCTION = `List every question on this paper that needs its own answer, in order, as the schema describes. Copy each one word for word, including any figures, values and units it gives (describe a diagram briefly in words if the question depends on it). Include the instructions' "answer any N" choices as normal questions; list them all. If the pages aren't an exam paper or contain no questions, return an empty list.`

const solveInstruction = (questions) =>
  `Solve these questions from the paper, with full working:\n\n${questions
    .map((q) => `Question ${q.number}${q.marks ? ` (${q.marks})` : ''}: ${q.question}`)
    .join('\n\n')}\n\nReturn one solution per question, with the same numbers.`

const costOf = (messages) => {
  let cost = 0
  for (const m of messages) {
    const price = PRICING[priceKey(m.model)]
    if (!price) return null
    const u = m.usage ?? {}
    cost +=
      (((u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) * 1.25 + (u.cache_read_input_tokens ?? 0) * 0.1) * price.input + (u.output_tokens ?? 0) * price.output) / 1e6
  }
  return cost
}

// `images` are the pages: [{ ref, unit: 'Page', mediaType, data }].
// `fast` (plans with fastModel, like their packs) solves with the fast model.
export async function solvePastQuestions({ images, fileName = '', signal, onCost, fast = false, client = getClient(), model = fast ? FAST_MODEL : MODEL }) {
  if (!images?.length) throw new StudyGuideError('Add the pages of the paper first.', 400)
  const started = Date.now()
  const messages = []
  const pages = [
    ...images.flatMap((img) => [
      { type: 'text', text: `[[Page ${img.ref}]]` },
      { type: 'image', source: { type: 'base64', media_type: img.mediaType, data: img.data } },
    ]),
  ]
  // The cache covers every page.
  pages[pages.length - 1] = { ...pages.at(-1), cache_control: { type: 'ephemeral' } }

  const ask = async (label, instruction, schema, maxTokens) => {
    for (let attempt = 1; ; attempt++) {
      try {
        const { data, message } = await callClaude({ client, model, system: SYSTEM, notes: pages, instruction, schema, maxTokens, effort: EFFORT, signal })
        messages.push(message)
        const u = message.usage ?? {}
        console.log(`[solve] ${label} in=${u.input_tokens} cache_write=${u.cache_creation_input_tokens ?? 0} cache_read=${u.cache_read_input_tokens ?? 0} out=${u.output_tokens}`)
        return data
      } catch (err) {
        const retryable = err instanceof StreamStalledError || /Unexpected event order|terminated|ECONNRESET|socket hang up/i.test(err.message)
        if (!retryable || attempt > 1 || signal?.aborted || Date.now() - started > 150_000) throw err
        console.warn(`[solve] ${label} failed (${err.message}); retrying`)
      }
    }
  }

  try {
    const paper = await ask('read', READ_INSTRUCTION, PAPER_SCHEMA, 16_000)
    const questions = paper.questions.slice(0, MAX_QUESTIONS)
    if (questions.length === 0) throw new StudyGuideError('Neo couldn’t find any questions on these pages. Try clearer photos of the exam paper.', 422)

    const batches = []
    for (let i = 0; i < questions.length; i += PER_CALL) batches.push(questions.slice(i, i + PER_CALL))
    const solved = new Array(batches.length)
    let next = 0
    const worker = async () => {
      while (next < batches.length) {
        const i = next++
        solved[i] = (await ask(`solve ${i + 1}/${batches.length}`, solveInstruction(batches[i]), SOLUTIONS_SCHEMA, 24_000)).solutions
      }
    }
    await Promise.all(Array.from({ length: Math.min(PARALLEL, batches.length) }, worker))

    const byNumber = new Map(solved.flat().map((s) => [s.number, s]))
    const result = {
      kind: 'solutions',
      title: paper.title || 'Past questions',
      course: paper.course || '',
      fileName,
      questions: questions.map((q, i) => {
        const s = byNumber.get(q.number) ?? solved.flat()[i] ?? {}
        return { ...q, topic: s.topic ?? '', steps: s.steps ?? [], answer: s.answer ?? '', tip: s.tip ?? '' }
      }),
    }
    return result
  } finally {
    const cost = costOf(messages)
    onCost?.(cost)
    console.log(`[solve] model=${model} pages=${images.length} calls=${messages.length} cost≈${cost === null ? 'unknown' : `$${cost.toFixed(3)}`} time=${((Date.now() - started) / 1000).toFixed(1)}s`)
  }
}

// Expected cost in USD, for reserving the allowance: reading the pages once
// at full price, then each solving call reading them from the cache and
// writing about 1.5K tokens per question.
export function estimateSolveUsd(pages, fast = false) {
  const model = fast ? FAST_MODEL : MODEL
  const price = PRICING[priceKey(model)] ?? { input: 3, output: 15 }
  const pageTokens = 1600
  const questions = Math.min(MAX_QUESTIONS, pages * 3)
  const calls = 1 + Math.ceil(questions / PER_CALL)
  const input = pages * pageTokens * 1.25 + (calls - 1) * pages * pageTokens * 0.1 + calls * 1500
  // Models that think write more per answer.
  const output = 3000 + questions * (/haiku/.test(model) ? 900 : 1500)
  return (input * price.input + output * price.output) / 1e6
}

// "Snap one question": a photo of one question (or several, with `focus`
// saying which), or the question typed out, read and solved in one call, so
// it's quicker and cheaper than a paper. Returns a solved paper with one
// question and `single: true`.
export const MAX_QUESTION_TEXT = 4000

const SOLUTION_FIELDS = SOLUTIONS_SCHEMA.properties.solutions.items.properties
const ONE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['found', 'course', 'number', 'question', 'marks', 'topic', 'steps', 'answer', 'tip'],
  properties: {
    found: { type: 'boolean', description: 'false if there is no question to solve (e.g. the photo shows something else, or is unreadable).' },
    course: { type: 'string', description: 'The subject, e.g. "Physics" or "Engineering Mathematics", or the course code if shown.' },
    number: { type: 'string', description: 'Its number if shown, e.g. "3b", else "".' },
    question: { type: 'string', description: 'The question, word for word, with any data it gives. LaTeX for formulas.' },
    marks: { type: 'string', description: 'The marks shown for it, e.g. "10 marks", or "".' },
    topic: SOLUTION_FIELDS.topic,
    steps: SOLUTION_FIELDS.steps,
    answer: SOLUTION_FIELDS.answer,
    tip: SOLUTION_FIELDS.tip,
  },
}

function oneInstruction({ text, focus, hasImage }) {
  const parts = []
  if (hasImage) {
    parts.push(
      focus
        ? `The picture above is a question a student wants solved. It may show several; solve only this one: "${focus}".`
        : 'The picture above is a question a student wants solved. If it shows several questions, solve the main or first complete one.',
    )
    if (text) parts.push(`The student adds: ${text}`)
  } else {
    parts.push(`Solve this question:\n\n${text}`)
  }
  parts.push('Copy the question word for word, then solve it with full working, as the schema describes. If there is no question to solve, set found to false and leave the other fields short.')
  return parts.join('\n\n')
}

export async function solveOneQuestion({ image, text = '', focus = '', signal, onCost, fast = false, client = getClient(), model = fast ? FAST_MODEL : MODEL }) {
  if (!image && !text.trim()) throw new StudyGuideError('Add a photo of the question, or type it.', 400)
  const started = Date.now()
  const messages = []
  const notes = image
    ? [{ type: 'image', source: { type: 'base64', media_type: image.mediaType, data: image.data } }]
    : [{ type: 'text', text: 'A student is asking Neo to solve one question.' }]
  const instruction = oneInstruction({ text: text.trim(), focus: focus.trim(), hasImage: Boolean(image) })
  try {
    for (let attempt = 1; ; attempt++) {
      try {
        const { data, message } = await callClaude({ client, model, system: SYSTEM, notes, instruction, schema: ONE_SCHEMA, maxTokens: 16_000, effort: EFFORT, signal })
        messages.push(message)
        if (!data.found || !data.question?.trim()) {
          throw new StudyGuideError(
            image ? 'Neo couldn’t find a question in that photo. Try a closer, clearer photo of just the question.' : 'Neo couldn’t find a question to solve there.',
            422,
          )
        }
        const topic = (data.topic ?? '').trim()
        return {
          kind: 'solutions',
          single: true,
          title: topic ? topic[0].toUpperCase() + topic.slice(1) : 'Your question',
          course: data.course ?? '',
          fileName: '',
          questions: [
            { number: data.number || '1', question: data.question, marks: data.marks ?? '', topic, steps: data.steps ?? [], answer: data.answer ?? '', tip: data.tip ?? '' },
          ],
        }
      } catch (err) {
        const retryable = err instanceof StreamStalledError || /Unexpected event order|terminated|ECONNRESET|socket hang up/i.test(err.message)
        if (!retryable || attempt > 1 || signal?.aborted) throw err
        console.warn(`[solve-one] failed (${err.message}); retrying`)
      }
    }
  } finally {
    const cost = costOf(messages)
    onCost?.(cost)
    console.log(`[solve-one] model=${model} image=${Boolean(image)} cost≈${cost === null ? 'unknown' : `$${cost.toFixed(3)}`} time=${((Date.now() - started) / 1000).toFixed(1)}s`)
  }
}

// Expected cost of one question: the photo (or text) once, and the working.
export function estimateOneUsd(hasImage, fast = false) {
  const model = fast ? FAST_MODEL : MODEL
  const price = PRICING[priceKey(model)] ?? { input: 3, output: 15 }
  const input = (hasImage ? 1600 : 0) + 1500
  const output = /haiku/.test(model) ? 2500 : 4000
  return (input * price.input + output * price.output) / 1e6
}
