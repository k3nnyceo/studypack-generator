// "Why was I wrong?" (src/components/WhyWrong.jsx): what Neo is asked
// about a wrong quiz answer.
import { refLabel } from './sourceRefs.js'

const LETTERS = 'ABCDEFGHIJ'

// The question Neo is asked: the quiz question, the options, what the student
// picked and the right answer, with where it is in the notes.
export function mistakeQuestion(question, answer, source) {
  const options = question.options.map((o, i) => `${LETTERS[i]}. ${o}`).join('\n')
  const where = source && question.sourcePages?.length ? `\nIt's based on ${refLabel(question.sourcePages, source)} of my notes.` : ''
  return `I got this quiz question wrong.

Question: ${question.question}
${options}

My answer: ${answer.selected}
Correct answer: ${question.options[question.correctIndex]}${where}

Why is my answer wrong, and why is the correct one right? Explain the idea I've mixed up, using my notes, in under 120 words. End with one short line, starting "Remember:", that will help me get it right next time.`
}
