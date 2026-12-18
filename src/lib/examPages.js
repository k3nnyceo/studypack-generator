// The plain pages search engines can list for Exam prep (/jamb-practice.html
// and the others). They work without JavaScript and are written at build time
// by scripts/examPages.js from the question bank, so their counts and sample
// questions always match the app. The addresses end in .html because the
// service worker (public/sw.js) keeps every other page as the app itself.
import { EXAM_QUESTIONS } from './examQuestions.js'
import { BANK_SIZE, EXAMS, SUBJECTS, WAEC_GRADES, topicsOf } from './examPrep.js'
import { examPrepUrl } from './mockLinks.js'
import { WAEC_THEORY } from './waecTheory.js'

const THEORY_COUNT = Object.values(WAEC_THEORY).flat().length
const THEORY_SUBJECTS = Object.keys(WAEC_THEORY).map((id) => SUBJECTS[id])

export const EXAM_PAGES = {
  jamb: {
    path: '/jamb-practice.html',
    title: 'Free JAMB practice questions and timed mock',
    description: 'Practise JAMB questions with explained answers, then sit a timed mock scored out of 400, including a full 180-question one. Free, no sign-up.',
    intro: 'Sit a timed JAMB mock on your phone, get a score out of 400, and see why each answer is right. It’s free and you don’t need an account.',
    how: [
      'Use of English is always included. Pick your other three subjects.',
      'Choose a short mock (10 or 20 questions a subject) or the full one: 180 questions in 2 hours, with 60 in Use of English and 40 in each other subject.',
      'Every mock runs at 40 seconds a question, the pace of the full exam.',
      'Each subject counts for 100, so your score is out of 400.',
      'Afterwards you see every answer explained and the topics to work on next.',
    ],
    faq: [
      ['What score does the mock give me?', 'A practice score out of 400 on StudyPack’s own questions. Use it to find weak topics and to watch yourself improve. It doesn’t predict your real result.'],
      ['Can I stop and come back?', 'Yes. Your answers are saved on your phone as you go. The clock keeps running while you’re away, as it would in the exam.'],
    ],
  },
  waec: {
    path: '/waec-practice.html',
    title: 'Free WAEC practice questions: objective and theory',
    description: 'Practise WAEC objective and theory questions by subject, with explained answers, and get a practice grade from A1 to F9. Free, no sign-up.',
    intro: 'Pick a subject, answer timed objective questions, and get a practice grade from A1 to F9 with every answer explained. Then try written theory questions with model answers. It’s free and you don’t need an account.',
    how: [
      'Pick one subject at a time.',
      'Choose 10 or 20 objective questions, with 75 seconds for each.',
      'You get a percentage and a practice grade from A1 to F9.',
      'Afterwards you see every answer explained and the topics to work on next.',
      `For Paper 2, tap “Practise theory questions”: ${THEORY_COUNT} written questions with marks and model answers.`,
    ],
    grades: true,
    theory: true,
    faq: [
      [
        'Does it cover theory and practicals?',
        `Theory, yes: ${THEORY_COUNT} written questions in ${THEORY_SUBJECTS.slice(0, -1).join(', ')} and ${THEORY_SUBJECTS.at(-1)}. It doesn’t cover practicals or English essays, so practise those with your teacher or textbook.`,
      ],
      ['Who marks my theory answers?', 'You can check your answer against the model answer and marking points. If you sign in, Neo, StudyPack’s AI tutor, can mark it for you within your plan’s limits. Neo can make mistakes, so check with your teacher too.'],
      ['Is the grade official?', 'No. It’s a practice grade from your percentage on our questions, to show you where you stand.'],
    ],
  },
  putme: {
    path: '/post-utme-practice.html',
    title: 'Free Post-UTME practice questions and mock',
    description: 'Practise quick Post-UTME style questions in up to four subjects, timed, with every answer explained. Free, no sign-up.',
    intro: 'Practise answering quickly: up to four subjects, 30 seconds a question, with every answer explained. It’s free and you don’t need an account.',
    how: [
      'Pick the subjects your school asks for, up to four.',
      'Choose 10 or 20 questions a subject, at 30 seconds each.',
      'You get a percentage for the mock and a score for each subject.',
      'Afterwards you see every answer explained and the topics to work on next.',
    ],
    faq: [
      ['Is this my school’s Post-UTME?', 'No. Every school sets its own screening: the subjects, number of questions and time can all differ. Check your school’s website, then use this to practise speed and accuracy.'],
      ['Which subjects should I pick?', 'Start with the subjects you sat in JAMB, unless your school says otherwise.'],
    ],
  },
}

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

// Two questions a subject, each from a different topic. Every exam gets its own
// (`turn`), and the right answer moves around instead of always being A.
export function samplesFor(exam) {
  const turn = Object.keys(EXAM_PAGES).indexOf(exam)
  return Object.keys(SUBJECTS).flatMap((subject, s) =>
    [0, 1].map((k) => {
      const topics = topicsOf(subject)
      const { topic } = topics[(turn * 2 + k) % topics.length]
      const [, question, options, why] = EXAM_QUESTIONS[subject].find((row) => row[0] === topic)
      const at = (s + k * 2 + turn) % options.length
      const others = options.slice(1)
      return { subject, topic, question, options: [...others.slice(0, at), options[0], ...others.slice(at)], answer: at, why }
    }),
  )
}

// One written question from each theory subject, with its model answer.
export function theoryHtml() {
  return `
      <h2>Try ${THEORY_SUBJECTS.length} WAEC theory questions</h2>
      <p>One from each subject with theory practice. Write your answer on paper first, then compare.</p>
${Object.entries(WAEC_THEORY)
  .map(
    ([subject, [q]]) => `      <article>
        <p class="topic">${escapeHtml(`${SUBJECTS[subject]} · ${q.topic} · ${q.marks} marks`)}</p>
        <p class="question">${escapeHtml(q.question)}</p>
        <details>
          <summary>Show the model answer</summary>
${q.modelAnswer
  .split('\n\n')
  .map((part) => `          <p>${escapeHtml(part).replaceAll('\n', '<br />')}</p>`)
  .join('\n')}
          <p><strong>Marks are for:</strong></p>
          <ul>
${q.markingPoints.map((point) => `            <li>${escapeHtml(point)}</li>`).join('\n')}
          </ul>
        </details>
      </article>`,
  )
  .join('\n')}
`
}

export function examPageHtml(exam, site) {
  const page = EXAM_PAGES[exam]
  const { name } = EXAMS[exam]
  const start = escapeHtml(examPrepUrl({ origin: '', exam, ref: `page-${exam}` }))
  const image = escapeHtml(`${site}/api/pack-page?image=1&mock=${exam}`)
  const samples = samplesFor(exam)
  const meta = { title: escapeHtml(`${page.title} | StudyPack`), description: escapeHtml(page.description), url: `${site}${page.path}` }
  const faq = [
    ['Are these real past questions?', `No. StudyPack wrote them on common syllabus topics. StudyPack isn’t connected to ${exam === 'putme' ? 'any university' : name}.`],
    ...page.faq,
    ['Is it really free?', 'Yes. The mocks and the question bank are free, with no sign-up.'],
  ]
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${meta.title}</title>
    <meta name="description" content="${meta.description}" />
    <link rel="canonical" href="${meta.url}" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <meta name="theme-color" content="#7440df" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="StudyPack" />
    <meta property="og:title" content="${meta.title}" />
    <meta property="og:description" content="${meta.description}" />
    <meta property="og:url" content="${meta.url}" />
    <meta property="og:image" content="${image}" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="stylesheet" href="/legal.css" />
    <link rel="stylesheet" href="/exam-pages.css" />
  </head>
  <body>
    <header>
      <a class="brand" href="/">StudyPack</a>
      <nav><a href="${start}">Start a mock</a></nav>
    </header>
    <main>
      <h1>${escapeHtml(page.title)}</h1>
      <p>${escapeHtml(page.intro)}</p>
      <p><a class="start" href="${start}">Start a free ${name} mock</a></p>

      <h2>How it works</h2>
      <ul>
${page.how.map((line) => `        <li>${escapeHtml(line)}</li>`).join('\n')}
      </ul>
${
  page.grades
    ? `
      <h2>Practice grades</h2>
      <table>
        <tr><th>Your score</th><th>Grade</th></tr>
${WAEC_GRADES.map(([from, grade]) => `        <tr><td>${from ? `${from}% and above` : `Below ${WAEC_GRADES.at(-2)[0]}%`}</td><td>${grade}</td></tr>`).join('\n')}
      </table>
`
    : ''
}
      <h2>Try ${samples.length} ${name} practice questions</h2>
      <p>Two from each subject. Work each one out first, then open the answer.</p>
${samples
  .map(
    (q, i) => `${i % 2 ? '' : `      <h3>${escapeHtml(SUBJECTS[q.subject])}</h3>\n`}      <article>
        <p class="topic">${escapeHtml(q.topic)}</p>
        <p class="question">${i + 1}. ${escapeHtml(q.question)}</p>
        <ol type="A">
${q.options.map((o) => `          <li>${escapeHtml(o)}</li>`).join('\n')}
        </ol>
        <details>
          <summary>Show the answer</summary>
          <p><strong>${'ABCD'[q.answer]}. ${escapeHtml(q.options[q.answer])}</strong></p>
          <p>${escapeHtml(q.why)}</p>
        </details>
      </article>`,
  )
  .join('\n')}
      <p><a class="start" href="${start}">Practise with a timed mock</a></p>
${page.theory ? theoryHtml() : ''}
      <h2>Topics in the question bank</h2>
      <p>${BANK_SIZE} questions, each with an explained answer. In the app you can practise one topic at a time.</p>
${Object.entries(SUBJECTS)
  .map(([id, subject]) => `      <p><strong>${escapeHtml(subject)}:</strong> ${escapeHtml(topicsOf(id).map((t) => t.topic).join(', '))}.</p>`)
  .join('\n')}

      <h2>Common questions</h2>
${faq.map(([q, a]) => `      <h3>${escapeHtml(q)}</h3>\n      <p>${escapeHtml(a)}</p>`).join('\n')}

      <p class="contact">
        More practice: ${Object.entries(EXAM_PAGES)
          .filter(([id]) => id !== exam)
          .map(([id, p]) => `<a href="${p.path}">${EXAMS[id].name}</a>`)
          .join(' · ')} · <a href="/">Turn your notes into a study pack</a> · <a href="/privacy.html">Privacy</a> · <a href="/terms.html">Terms</a>
      </p>
    </main>
  </body>
</html>
`
}
