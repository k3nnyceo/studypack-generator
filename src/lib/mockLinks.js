// Links to Exam prep (/?mock=jamb#/exams): the exam is in the query, not the
// #/hash, so X and WhatsApp get a preview for that exam (server/packPage.js,
// server/shareCard.js). Kept apart from examPrep.js, whose questions the first
// screen and the server don't need.
export const MOCKS = {
  jamb: { name: 'JAMB', about: 'Use of English and 3 other subjects, scored out of 400' },
  waec: { name: 'WAEC', about: 'Objective questions, graded A1 to F9' },
  putme: { name: 'Post-UTME', about: 'Quick questions in up to 4 subjects' },
}

export const readMockParam = (params) => {
  const exam = params.get('mock')
  return Object.hasOwn(MOCKS, exam ?? '') ? exam : null
}

// The exam in the link this visit came through, taken out of the address bar.
export function takeMockParam() {
  const url = new URL(window.location.href)
  if (!url.searchParams.has('mock')) return null
  const exam = readMockParam(url.searchParams)
  url.searchParams.delete('mock')
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
  return exam
}

export const examPrepUrl = ({ origin = window.location.origin, exam = 'jamb', ref = 'share-mock' } = {}) =>
  `${origin}/?mock=${exam}&ref=${encodeURIComponent(ref)}#/exams`
