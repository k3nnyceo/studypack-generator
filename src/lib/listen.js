// Listen mode: the study guide read aloud by the device's own voice (the Web
// Speech API's speechSynthesis), so it costs nothing and needs no connection
// when the voice is installed on the device. src/components/ListenPlayer.jsx
// plays it.
//
// A module becomes a list of short lines (a sentence or two each): Chrome
// stops long utterances partway, and short ones let the student skip back.

const MAX_LINE = 220
export const RATES = [0.75, 1, 1.25, 1.5]
const RATE_KEY = 'studypack.listenRate.v1'

const GREEK = 'alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi pi rho sigma tau upsilon phi chi psi omega'.split(' ')
const POWERS = { 2: 'squared', 3: 'cubed' }

// Maths in LaTeX ($…$) as words, roughly the way a lecturer would say it.
export function sayMaths(tex) {
  let s = tex
  for (let i = 0; i < 4; i++) {
    s = s
      .replace(/\\(?:d|t)?frac\{([^{}]*)\}\{([^{}]*)\}/g, ' $1 over $2 ')
      .replace(/\\sqrt\{([^{}]*)\}/g, ' the square root of $1 ')
      .replace(/\^\{([^{}]*)\}/g, (_, p) => ` ${POWERS[p.trim()] ?? `to the power ${p}`} `)
      .replace(/_\{([^{}]*)\}/g, ' sub $1 ')
      .replace(/\\(?:text|mathrm|mathbf|operatorname)\{([^{}]*)\}/g, ' $1 ')
  }
  return s
    .replace(/\^(\w)/g, (_, p) => ` ${POWERS[p] ?? `to the power ${p}`} `)
    .replace(/_(\w)/g, ' sub $1 ')
    .replace(/\\times|\\cdot/g, ' times ')
    .replace(/\\div/g, ' divided by ')
    .replace(/\\pm/g, ' plus or minus ')
    .replace(/\\approx/g, ' is approximately ')
    .replace(/\\(?:le|leq)\b/g, ' is less than or equal to ')
    .replace(/\\(?:ge|geq)\b/g, ' is greater than or equal to ')
    .replace(/\\neq?\b/g, ' is not equal to ')
    .replace(/\\(?:int)\b/g, ' the integral of ')
    .replace(/\\(?:sum)\b/g, ' the sum of ')
    .replace(/\\infty/g, ' infinity ')
    .replace(/\\(Delta|delta)\b/g, ' delta ')
    .replace(/\\([A-Za-z]+)/g, (_, name) => (GREEK.includes(name.toLowerCase()) ? ` ${name.toLowerCase()} ` : ' '))
    .replace(/=/g, ' equals ')
    .replace(/[{}]/g, ' ')
    .replace(/\\[,;!]/g, ' ')
}

// Text as it should be spoken: maths in words, no markdown or citations.
export function speakable(text) {
  return String(text ?? '')
    .replace(/\$\$?([^$]+)\$\$?/g, (_, tex) => sayMaths(tex))
    .replace(/\[\[[^\]]*\]\]/g, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(^|\s)\*([^*\n]+)\*/g, '$1$2')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s*#+\s*/gm, '')
    .replace(/^\s*[-•]\s+/gm, '')
    .replace(/\be\.g\.,?/gi, 'for example,')
    .replace(/\bi\.e\.,?/gi, 'that is,')
    .replace(/\betc\./gi, 'and so on.')
    .replace(/\bvs\.?\s/gi, 'versus ')
    .replace(/→/g, ' leads to ')
    .replace(/\s+/g, ' ')
    .trim()
}

// Sentences of at most MAX_LINE characters; longer ones split at commas.
export function toLines(text) {
  const clean = speakable(text)
  if (!clean) return []
  const sentences = clean.match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)/g) ?? [clean]
  const lines = []
  for (const raw of sentences) {
    const sentence = raw.trim()
    if (!sentence) continue
    if (sentence.length <= MAX_LINE) {
      // Join short sentences so the voice doesn't stop and start too often.
      const last = lines.at(-1)
      if (last && last.length + sentence.length < 120 && !/[:]$/.test(last)) lines[lines.length - 1] = `${last} ${sentence}`
      else lines.push(sentence)
      continue
    }
    let current = ''
    for (const part of sentence.split(/(?<=[,;:])\s+/)) {
      if (current && current.length + part.length + 1 > MAX_LINE) {
        lines.push(...wrap(current))
        current = part
      } else current = current ? `${current} ${part}` : part
    }
    if (current) lines.push(...wrap(current))
  }
  return lines
}

// A run of text with no punctuation to split at: split between words.
function wrap(text) {
  const out = []
  let rest = text
  while (rest.length > MAX_LINE) {
    const cut = rest.lastIndexOf(' ', MAX_LINE)
    const at = cut > 40 ? cut : MAX_LINE
    out.push(rest.slice(0, at))
    rest = rest.slice(at).trimStart()
  }
  if (rest) out.push(rest)
  return out
}

// What's read for a module: [{ part, text }], part being where it is
// ('Summary', 'Key points', …) for the player to show.
export function moduleScript(module, number) {
  const out = []
  const add = (part, text) => toLines(text).forEach((line) => out.push({ part, text: line }))
  add('Summary', `Module ${number}. ${module.title}.`)
  for (const para of String(module.summary ?? '').split(/\n{2,}/)) add('Summary', para)
  if (module.keyPoints?.length) {
    add('Key points', 'Key points.')
    module.keyPoints.forEach((p) => add('Key points', p))
  }
  if (module.definitions?.length) {
    add('Definitions', 'Key definitions.')
    module.definitions.forEach((d) => add('Definitions', `${d.term}: ${d.definition}`))
  }
  ;(module.workedExamples ?? []).forEach((e, i) => {
    const part = `Example ${i + 1}`
    add(part, `Worked example ${i + 1}: ${e.title}.`)
    add(part, e.problem)
    add(part, 'Try it yourself first. Here is the solution.')
    ;(e.steps ?? []).forEach((step, j) => add(part, `Step ${j + 1}. ${step}`))
    add(part, `The answer: ${e.answer}`)
  })
  return out
}

// The best voice for a Nigerian student: Nigerian English, then British, then
// any English; voices on the device (they work offline) before online ones.
export function pickVoice(voices) {
  const english = voices.filter((v) => /^en([-_]|$)/i.test(v.lang))
  const rank = (v) => {
    const lang = v.lang.replace('_', '-').toLowerCase()
    const region = lang === 'en-ng' ? 0 : lang === 'en-gb' ? 1 : lang === 'en-us' ? 2 : 3
    return (v.localService ? 0 : 10) + region + (v.default ? -0.5 : 0)
  }
  return english.sort((a, b) => rank(a) - rank(b))[0] ?? voices[0] ?? null
}

export const canListen = () => typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window

export function savedRate() {
  try {
    const rate = Number(localStorage.getItem(RATE_KEY))
    return RATES.includes(rate) ? rate : 1
  } catch {
    return 1
  }
}
export function saveRate(rate) {
  try {
    localStorage.setItem(RATE_KEY, String(rate))
  } catch {
    // Storage blocked: back to normal speed next time.
  }
}
