import AnthropicBedrock from '@anthropic-ai/bedrock-sdk'
import Anthropic from '@anthropic-ai/sdk'
import { validateStudyGuide } from '../src/lib/studyGuideFormat.js'

// Claude is reached through Amazon Bedrock when BEDROCK_API_KEY is set, and
// through the Claude API (ANTHROPIC_API_KEY) otherwise. Keys are read only from
// the server's environment and never reach the browser.
export const PROVIDER = process.env.BEDROCK_API_KEY ? 'bedrock' : 'anthropic'
const BEDROCK_REGION = process.env.BEDROCK_REGION || 'us-east-1'

// Model and effort can be changed per deployment without a code change.
// The Bedrock default is the most capable Claude model this account can use
// (Opus 4.6 on Bedrock's InvokeModel endpoint; newer models aren't enabled).
export const MODEL = process.env.STUDY_GUIDE_MODEL || (PROVIDER === 'bedrock' ? 'global.anthropic.claude-opus-4-6-v1' : 'claude-opus-5')
const EFFORT = process.env.STUDY_GUIDE_EFFORT || 'high'
// The planning call only writes a short outline, so it runs on a fast model:
// on Bedrock, Sonnet often waits 25-30 s before it starts replying, Haiku 3-4 s.
const PLAN_MODEL =
  process.env.STUDY_GUIDE_PLAN_MODEL || (PROVIDER === 'bedrock' ? 'global.anthropic.claude-haiku-4-5-20251001-v1:0' : 'claude-haiku-4-5')
const PLAN_EFFORT = process.env.STUDY_GUIDE_PLAN_EFFORT || 'low'
// Packs on plans with the fast model (Free) are written by it too: about a
// third of Sonnet's cost, with simpler summaries and examples.
export const FAST_MODEL = process.env.STUDY_GUIDE_FAST_MODEL || PLAN_MODEL
// Haiku 4.5 takes neither adaptive thinking nor the effort setting.
const thinks = (model) => !/haiku/.test(model)

// USD per million tokens at Anthropic's list prices, for the cost line in the
// server log. Bedrock bills through AWS; its global endpoints match these rates.
export const PRICING = {
  'claude-opus-5': { input: 5, output: 25 },
  'claude-opus-4-8': { input: 5, output: 25 },
  'claude-opus-4-6': { input: 5, output: 25 },
  'claude-sonnet-5': { input: 2, output: 10 },
  'claude-sonnet-4-6': { input: 3, output: 15 },
  'claude-haiku-4-5': { input: 1, output: 5 },
}
// "global.anthropic.claude-opus-4-6-v1" / "claude-haiku-4-5-20251001" -> "claude-opus-4-6" / "claude-haiku-4-5"
export const priceKey = (model = '') =>
  model.replace(/^(global|us|eu|apac|jp)\./, '').replace(/^anthropic\./, '').replace(/(-v\d+(:\d+)?|-\d{8}(-v\d+:\d+)?)$/, '')

// Generation runs in two stages so long lectures finish well inside a serverless
// time limit: one call plans the guide (title, course, topic, overview, and the
// module outline), then one call per module writes that module, all in
// parallel. Every call starts with the same system prompt and notes, marked for
// prompt caching: the planning call writes the cache and the module calls,
// started after it, read it, so the notes are only paid for once at full price.
//
// Structured outputs constrain each response to its schema. Every object needs
// `additionalProperties: false` and an exhaustive `required` list.
//
// Every item records the slides or pages it came from, so the app can open
// the source viewer at them.
const SOURCE_PAGES = {
  type: 'array',
  items: { type: 'integer' },
  description: 'The slide or page numbers, from the [[Slide N]] / [[Page N]] markers in the notes, that this is based on. Empty for notes labelled with time ranges.',
}

const MODULE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'sourceRange', 'summary', 'keyPoints', 'definitions', 'workedExamples', 'quiz', 'theory'],
  properties: {
    title: { type: 'string' },
    sourceRange: { type: 'string', description: 'Which pages or slides this module draws from, from the [[Slide N]] / [[Page N]] markers, e.g. "Slides 4-11".' },
    summary: { type: 'string', description: 'A clear explanatory summary of the module, 1-3 paragraphs.' },
    keyPoints: { type: 'array', items: { type: 'string' } },
    definitions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['term', 'definition', 'sourcePages'],
        properties: { term: { type: 'string' }, definition: { type: 'string' }, sourcePages: SOURCE_PAGES },
      },
    },
    workedExamples: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'problem', 'steps', 'answer', 'sourcePages'],
        properties: {
          title: { type: 'string' },
          problem: { type: 'string' },
          steps: { type: 'array', items: { type: 'string' } },
          answer: { type: 'string' },
          sourcePages: SOURCE_PAGES,
        },
      },
    },
    quiz: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['question', 'options', 'correctIndex', 'explanation', 'sourcePages'],
        properties: {
          question: { type: 'string' },
          options: { type: 'array', items: { type: 'string' } },
          correctIndex: { type: 'integer', description: 'Position of the correct option, counting from 0.' },
          explanation: { type: 'string' },
          sourcePages: SOURCE_PAGES,
        },
      },
    },
    theory: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['question', 'marks', 'modelAnswer', 'markingPoints', 'sourcePages'],
        properties: {
          question: { type: 'string' },
          marks: { type: 'integer', description: 'Marks an examiner might award, e.g. 5-15.' },
          modelAnswer: { type: 'string' },
          markingPoints: { type: 'array', items: { type: 'string' } },
          sourcePages: SOURCE_PAGES,
        },
      },
    },
  },
}

// The same module without theory questions, for plans that don't include them.
const { theory: _theory, ...plainModuleProperties } = MODULE_SCHEMA.properties
const MODULE_SCHEMA_PLAIN = {
  ...MODULE_SCHEMA,
  required: MODULE_SCHEMA.required.filter((key) => key !== 'theory'),
  properties: plainModuleProperties,
}

const PLAN_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'course', 'topic', 'overview', 'modules'],
  properties: {
    title: { type: 'string', description: 'A concise title for the study guide.' },
    course: { type: 'string', description: 'The course this lecture belongs to, e.g. "MECH 2201 Strength of Materials".' },
    topic: { type: 'string', description: "A short name for this lecture's topic." },
    overview: { type: 'string', description: '2-4 sentences on what the material covers and how the modules fit together.' },
    modules: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'sourceRange', 'focus'],
        properties: {
          title: { type: 'string' },
          sourceRange: { type: 'string', description: 'Which pages or slides the module draws from, from the [[Slide N]] / [[Page N]] markers, e.g. "Slides 4-11".' },
          focus: {
            type: 'string',
            description: 'Exactly which concepts, terms, formulas and examples from the notes belong in this module.',
          },
        },
      },
    },
  },
}

const MAX_MODULES = 10

// Identical for every call so the cached prefix is shared; the stage-specific
// instruction comes after the notes.
const THEORY_RULE = `
- theory: exactly 2 exam-style written questions of the kind set in university exams, such as "Explain…", "Derive…", "Calculate…" or "Distinguish between…". Give the marks an examiner might award (typically 5-10), a concise modelAnswer a strong student could write in the exam (about 120-250 words, with the working for calculations), and 3-5 markingPoints: short phrases naming what an examiner would look for.`

// The same for every call of one pack, so they share the cached prefix.
// Theory questions are only written for plans that include them.
const systemPrompt = (theory) => `You turn a student's lecture notes into a study guide they can revise from.

The notes were extracted automatically from a PDF or PowerPoint, with each page or slide starting with a marker such as [[Page 4]] or [[Slide 4]], so expect broken line wraps, stray headers and footers, and slide fragments; or they are the captions of a lecture video, labelled with time ranges such as [10:00–15:00], so expect spoken language, repetition and caption errors (use the time ranges as the sourceRange). Reconstruct the intended meaning; ignore boilerplate such as page numbers and course codes.

The guide is organised into modules that follow the lecture's own topic boundaries. Each module has:
- summary: the ideas explained the way a good tutor would, not a list of slide titles.
- keyPoints: the facts or ideas a student most needs to remember.
- definitions: every important term the module introduces, defined precisely in plain language.
- workedExamples: 3 examples (up to 5 for a long, dense module) that apply the module's ideas, each with the problem, numbered reasoning steps, and the final answer. For quantitative topics use real calculations; for conceptual topics use scenarios, case analyses or "explain why" questions worked through step by step.
- quiz: 3-4 multiple-choice questions with 4 plausible options each, testing understanding rather than wording. correctIndex counts from 0. Give a one-sentence explanation of the right answer.${theory ? THEORY_RULE : ''}

Page and slide numbers always come from those markers, never from numbers printed in the text, so the app can open the exact page: a module's sourceRange names the pages or slides it draws from (e.g. "Slides 4-9"), and every definition, worked example and question lists its sourcePages, the slide or page numbers where the material it's based on appears. Be specific (usually 1-3 numbers, not the whole module's range), so a student can look up the exact slide. For notes labelled with time ranges, leave sourcePages empty.

Stay faithful to the notes. You may add standard background knowledge to make an explanation or example clearer, but don't contradict the source or invent course-specific facts such as dates, names or exam details.`

// Comes before the diagram pages (paid plans), which follow the notes.
const PICTURES_INTRO = `Below are pictures of the pages or slides in these notes that are mostly diagrams, graphs, charts, tables or photos. Each is labelled with its [[Page N]] or [[Slide N]] marker. The text above only has whatever words were on those pages, so use the pictures: explain what a diagram or graph shows when it's part of the module you are writing, read values and labels from it for definitions, worked examples and questions (e.g. "In the block diagram on page 9, which element…"), and cite its page in sourcePages. Ignore pictures that are only decoration.`

// The one-token call that writes the module calls' prompt cache while the plan
// is made. Its reply is cut off after a token and thrown away.
const WARM_UP_INSTRUCTION = 'Stage 2 of 2 will follow. Reply with an empty module for now.'

// How many modules the plan may use: about one per CHARS_PER_MODULE of notes.
// The planner is a fast model that splits too finely when left to judge;
// more modules write faster in parallel but each adds its own examples and
// questions, so the cap keeps a pack's cost where it was.
const CHARS_PER_MODULE = 2500
const moduleCap = (chars) => Math.min(MAX_MODULES, Math.max(3, Math.ceil(chars / CHARS_PER_MODULE)))

const planInstruction = (cap) => `Stage 1 of 2: plan the study guide. Give its title, course, topic and overview, and divide the notes into modules that follow the lecture's own topic boundaries: at most ${cap} modules, fewer if the lecture has fewer distinct topics. Every substantive part of the notes must belong to exactly one module. For each module give its title, sourceRange, and focus: 2-4 sentences naming exactly which concepts, terms, formulas and examples from the notes it covers. Each module will be written by a separate writer who sees only this outline, so the focus must make the boundaries between modules unambiguous.`

function moduleInstruction(plan, index) {
  const outline = plan.modules.map((m, i) => `${i + 1}. ${m.title} (${m.sourceRange})`).join('\n')
  const m = plan.modules[index]
  return `Stage 2 of 2: write module ${index + 1} of ${plan.modules.length} in full.

Guide: ${plan.title}
Outline:
${outline}

Module to write: ${m.title}
Source: ${m.sourceRange}
Focus: ${m.focus}

Write only this module. The other modules are written separately, so don't cover their material. Use exactly this title and sourceRange.`
}

// A call is treated as stuck if its first output takes longer than
// FIRST_OUTPUT_MS, or it then goes silent for STALL_MS. Bedrock's wait before
// the first output varies a lot (measured 2-36 s for the same request), but
// once a response starts it streams steadily.
const FIRST_OUTPUT_MS = 90_000
const STALL_MS = 45_000
// Other modules wait for module 1 to start, so they can read its prompt cache
// (an entry is only readable once its writer's response begins). If module 1
// hasn't started after CACHE_HEDGE_MS, module 2 is sent too as a second
// writer, and the rest go as soon as either starts. After CACHE_WAIT_MS they
// go regardless: a slow start mustn't hold the whole pack up. Releasing them
// all on a timer instead meant a slow module 1 made every call write the cache
// and none read it.
const CACHE_HEDGE_MS = 20_000
const CACHE_WAIT_MS = 45_000
// Only retry a stuck call if there's time for a second attempt within
// Vercel's 300-second limit.
const RETRY_BEFORE_MS = 170_000

export class StreamStalledError extends Error {}

// On Bedrock, a retry goes to the other cross-region version of the model
// (global <-> US-only), which tends to be slow at different moments.
const otherProfile = (model) =>
  PROVIDER !== 'bedrock' ? model : model.startsWith('global.') ? model.replace(/^global\./, 'us.') : model.replace(/^us\./, 'global.')

export class StudyGuideError extends Error {
  constructor(message, status = 500) {
    super(message)
    this.status = status
  }
}

let client
export function getClient() {
  client ??=
    PROVIDER === 'bedrock'
      ? new AnthropicBedrock({ apiKey: process.env.BEDROCK_API_KEY, awsRegion: BEDROCK_REGION })
      : new Anthropic()
  return client
}

// `signal` cancels the request, e.g. when the visitor closes the page.
// `onCost` receives the guide's estimated cost in USD (null if the model's
// price isn't known), which the usage meter charges to the student's plan.
// `theory` adds exam-style written questions to each module (paid plans).
// `images` are diagram pages ({ ref, unit, mediaType, data }) shown to the
// module writers as pictures (paid plans; src/lib/diagramPages.js).
// `fast` has the modules written by the fast model (plans with fastModel).
// `maxModules` overrides the cap from the notes' length (ready-made packs built
// from a short course outline: one module per topic). `client` and `timing`
// are for tests.
export async function generateStudyGuide({ text, fileName, images = [], signal, onCost, theory = false, fast = false, maxModules, client = getClient(), timing = {} }) {
  const moduleModel = fast ? FAST_MODEL : MODEL
  const { cacheHedgeMs = CACHE_HEDGE_MS, cacheWaitMs = CACHE_WAIT_MS } = timing
  const system = systemPrompt(theory)
  const started = Date.now()
  // One controller for every call: the visitor leaving, or any one call
  // failing, stops the rest so we aren't billed for work that will be discarded.
  const controller = new AbortController()
  const onAbort = () => controller.abort()
  signal?.addEventListener('abort', onAbort, { once: true })
  const messages = []
  const notesText = `<lecture_notes filename="${escapeAttr(fileName)}">\n${text}\n</lecture_notes>`
  // One call, retried once if its stream stalls or breaks, while there's still
  // time to finish inside the serverless limit. Bedrock occasionally stops
  // sending mid-response; without this, one stuck module failed the whole pack.
  // Diagram pages follow the notes, each labelled with its marker. The plan
  // is made from the text alone; the module writers see the pictures too.
  const pictures = images.length
    ? [
        { type: 'text', text: PICTURES_INTRO },
        ...images.flatMap((img) => [
          { type: 'text', text: `[[${img.unit} ${img.ref}]]` },
          { type: 'image', source: { type: 'base64', media_type: img.mediaType, data: img.data } },
        ]),
      ]
    : []
  const ask = async ({ label, model: baseModel = MODEL, instruction, schema, maxTokens, effort, cache = false, withPictures = false, onStart, raw = false }) => {
    const notes = [{ type: 'text', text: notesText }, ...(withPictures ? pictures : [])]
    // The cache covers everything up to and including the last notes block.
    if (cache) notes[notes.length - 1] = { ...notes.at(-1), cache_control: { type: 'ephemeral' } }
    for (let attempt = 1; ; attempt++) {
      const callStarted = Date.now()
      try {
        const model = attempt === 1 ? baseModel : otherProfile(baseModel)
        const { data, message, firstEventMs } = await callClaude({ client, model, system, notes, instruction, schema, maxTokens, effort, onStart, raw, signal: controller.signal })
        messages.push(message)
        const u = message.usage ?? {}
        console.log(
          `[study-guide] ${label} ${((Date.now() - callStarted) / 1000).toFixed(1)}s (started ${(firstEventMs / 1000).toFixed(1)}s)` +
            ` in=${u.input_tokens} cache_write=${u.cache_creation_input_tokens ?? 0} cache_read=${u.cache_read_input_tokens ?? 0} out=${u.output_tokens}${attempt > 1 ? ' (retry)' : ''}`,
        )
        return data
      } catch (err) {
        const retryable = err instanceof StreamStalledError || /Unexpected event order|terminated|ECONNRESET|socket hang up/i.test(err.message)
        if (!retryable || attempt > 1 || controller.signal.aborted || Date.now() - started > RETRY_BEFORE_MS) throw err
        console.warn(`[study-guide] ${label} failed after ${((Date.now() - callStarted) / 1000).toFixed(1)}s (${err.message}); retrying`)
      }
    }
  }

  const moduleSchema = theory ? MODULE_SCHEMA : MODULE_SCHEMA_PLAIN
  // A cache entry is readable only once its writer's response starts. While
  // the plan is being made, a one-token call with exactly the module calls'
  // prefix writes the cache, so every module can start (and read it) the
  // moment the plan is ready instead of waiting for module 1 to begin.
  let writerStarted
  const cacheReady = new Promise((resolve) => (writerStarted = resolve))
  const warm = ask({
    label: 'cache warm-up',
    model: moduleModel,
    instruction: WARM_UP_INSTRUCTION,
    schema: moduleSchema,
    maxTokens: 1,
    effort: EFFORT,
    cache: true,
    withPictures: true,
    raw: true,
  }).then(
    () => writerStarted('cache warmed while planning'),
    (err) => {
      if (!controller.signal.aborted) console.warn(`[study-guide] cache warm-up failed (${err.message}); module 1 will write the cache`)
    },
  )

  try {
    // The plan is a short outline. It isn't cached: its model and schema differ
    // from the module calls', so they couldn't reuse it.
    const plan = await ask({ label: 'plan', model: PLAN_MODEL, instruction: planInstruction(Math.min(MAX_MODULES, maxModules ?? moduleCap(text.length))), schema: PLAN_SCHEMA, maxTokens: 8000, effort: PLAN_EFFORT })
    if (!Array.isArray(plan.modules) || plan.modules.length === 0) {
      throw new StudyGuideError('Claude couldn’t find any topics in these notes.', 422)
    }
    plan.modules = plan.modules.slice(0, MAX_MODULES)
    const planMs = Date.now() - started

    // If the warm-up hasn't started replying yet, module 1 goes first as a
    // second writer; the others start the moment either begins (see
    // CACHE_HEDGE_MS).
    const writeModule = (i, onStart) =>
      ask({ label: `module ${i + 1}`, model: moduleModel, instruction: moduleInstruction(plan, i), schema: moduleSchema, maxTokens: 16000, effort: EFFORT, cache: true, withPictures: true, onStart }).then(
        (m) => ({ ...m, title: plan.modules[i].title, sourceRange: plan.modules[i].sourceRange }),
      )
    const count = plan.modules.length
    const runs = []
    let fail
    const failed = new Promise((_, reject) => (fail = reject))
    failed.catch(() => {})
    const launch = (i, onStart) => {
      if (runs[i]) return
      runs[i] = writeModule(i, onStart)
      runs[i].catch(fail)
    }
    const modulesStarted = Date.now()
    launch(0, () => writerStarted('module 1 started'))
    const timers = [
      setTimeout(() => {
        if (count < 2) return
        console.log(`[study-guide] module 1 not started after ${cacheHedgeMs / 1000}s; sending module 2 as a second cache writer`)
        launch(1, () => writerStarted('module 2 started'))
      }, cacheHedgeMs),
      setTimeout(() => writerStarted(`gave up waiting for a cache writer after ${cacheWaitMs / 1000}s`), cacheWaitMs),
    ]
    let modules
    try {
      const why = await Promise.race([cacheReady, failed])
      timers.forEach(clearTimeout) // a writer started: the hedge isn't needed
      if (controller.signal.aborted) throw new StudyGuideError('Generation was cancelled.', 499)
      if (count > 1) console.log(`[study-guide] ${why}; sending the other modules after ${((Date.now() - modulesStarted) / 1000).toFixed(1)}s`)
      for (let i = 1; i < count; i++) launch(i)
      modules = await Promise.all(runs)
    } catch (err) {
      controller.abort()
      throw err
    } finally {
      timers.forEach(clearTimeout)
    }

    await warm // long finished by now; its usage is part of the cost
    const cost = logUsage(messages, text.length, Date.now() - started, planMs, 'ok', images.length, moduleModel)
    const { title, course, topic, overview } = plan
    // The schemas guarantee each part's shape; this also checks what JSON Schema
    // can't express here, such as correctIndex being within the options.
    const result = validateStudyGuide({ title, course, topic, overview, modules })
    if (!result.ok) {
      console.error('Claude returned an invalid study guide:', result.errors)
      throw new StudyGuideError('Claude returned an incomplete study guide. Please try again.', 502)
    }
    onCost?.(cost)
    return result.guide
  } catch (err) {
    controller.abort() // e.g. the warm-up, if the plan failed
    if (messages.length) logUsage(messages, text.length, Date.now() - started, null, 'failed', images.length, moduleModel)
    throw err
  } finally {
    signal?.removeEventListener('abort', onAbort)
  }
}

// `raw`: return the message without checking or parsing it (the cache warm-up).
export async function callClaude({ client, model = MODEL, system, notes, instruction, schema, maxTokens, effort, onStart, raw = false, signal }) {
  // Server-side refusal fallbacks exist only on the Claude API (Opus/Fable tier):
  // if a safety classifier declines, it retries on the recommended model. Bedrock
  // doesn't offer them, so a refusal there is reported to the student instead.
  const fallback =
    PROVIDER === 'anthropic' && /^claude-(opus|fable)/.test(MODEL)
      ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }
      : null
  const messagesApi = fallback ? client.beta.messages : client.messages
  const stream = messagesApi.stream(
    {
      model,
      max_tokens: maxTokens,
      // Calls that share a cache must use the same thinking and effort settings.
      ...(thinks(model) && { thinking: { type: 'adaptive' } }),
      output_config: { ...(thinks(model) && { effort }), format: { type: 'json_schema', schema } },
      ...fallback,
      system,
      messages: [{ role: 'user', content: [...notes, { type: 'text', text: instruction }] }],
    },
    { signal },
  )
  if (onStart) stream.once('streamEvent', onStart)
  const callStarted = Date.now()
  let firstEvent = null
  let lastEvent = null
  let stalled = null
  stream.on('streamEvent', () => {
    lastEvent = Date.now()
    firstEvent ??= lastEvent
  })
  const watchdog = setInterval(() => {
    const now = Date.now()
    if (lastEvent === null ? now - callStarted > FIRST_OUTPUT_MS : now - lastEvent > STALL_MS) {
      stalled = lastEvent === null ? `no output after ${FIRST_OUTPUT_MS / 1000}s` : `no data for ${STALL_MS / 1000}s`
      stream.abort()
    }
  }, 5000)
  let message
  try {
    message = await stream.finalMessage()
  } catch (err) {
    if (stalled) throw new StreamStalledError(stalled)
    throw err
  } finally {
    clearInterval(watchdog)
  }

  const firstEventMs = lastEvent === null ? null : firstEvent - callStarted
  if (raw) return { data: null, message, firstEventMs }
  if (message.stop_reason === 'refusal') {
    throw new StudyGuideError('Claude declined to generate a study guide for this document.', 422)
  }
  if (message.stop_reason === 'max_tokens') {
    throw new StudyGuideError('The study guide was too long to finish. Try splitting the notes into smaller files.', 422)
  }

  // After a mid-stream fallback, content before the last `fallback` block came
  // from the model that declined and is discarded.
  const lastFallback = message.content.findLastIndex((block) => block.type === 'fallback')
  const json = message.content
    .slice(lastFallback + 1)
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('')
  try {
    return { data: JSON.parse(json), message, firstEventMs }
  } catch {
    throw new StudyGuideError('Claude returned a response that could not be read. Please try again.', 502)
  }
}

// One line per generation with tokens and estimated cost across all calls,
// which is how the real cost per study guide is measured (Vercel → Logs, or
// the local console). Cache writes cost 1.25x input, cache reads 0.1x.
// Returns the cost in USD, or null if the model's price isn't known.
function logUsage(messages, inputChars, ms, planMs, outcome = 'ok', pictures = 0, moduleModel = MODEL) {
  const sum = (k) => messages.reduce((n, m) => n + (m.usage?.[k] ?? 0), 0)
  const input = sum('input_tokens')
  const cacheWrite = sum('cache_creation_input_tokens')
  const cacheRead = sum('cache_read_input_tokens')
  const output = sum('output_tokens')
  // Each call at its own model's price (the plan runs on a cheaper model).
  let cost = 0
  for (const m of messages) {
    const price = PRICING[priceKey(m.model)]
    if (!price) {
      cost = null
      break
    }
    const u = m.usage ?? {}
    cost +=
      (((u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) * 1.25 + (u.cache_read_input_tokens ?? 0) * 0.1) * price.input +
        (u.output_tokens ?? 0) * price.output) /
      1e6
  }
  const fellBack = messages.some((m) => (m.usage?.iterations ?? []).some((i) => i.type === 'fallback_message'))
  console.log(
    `[study-guide] ${outcome} via=${PROVIDER} model=${moduleModel} plan_model=${PLAN_MODEL} effort=${thinks(moduleModel) ? EFFORT : 'n/a'} calls=${messages.length} chars=${inputChars}${pictures ? ` pictures=${pictures}` : ''}` +
      ` in=${input} cache_write=${cacheWrite} cache_read=${cacheRead} out=${output}` +
      ` cost≈${cost === null ? 'unknown' : `$${cost.toFixed(3)}`} time=${(ms / 1000).toFixed(1)}s` +
      `${planMs ? ` (plan ${(planMs / 1000).toFixed(1)}s)` : ''}${fellBack ? ' (fallback ran)' : ''}`,
  )
  return cost
}

function escapeAttr(value) {
  return String(value ?? '').replace(/[<>&"]/g, '')
}
