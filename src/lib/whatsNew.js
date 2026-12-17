// "New in StudyPack": short announcements on the home and Today screens for
// students who've been here before, one at a time, newest first. Closing one
// (or following its link) hides it on this device and shows the next.
//
// To announce something, add it to the top of the list with a new id. `view`
// opens a StudyPack screen; `url` opens a link; `needs` hides an item whose
// link isn't set up. `discordUrl` is DISCORD_URL and `contactEmail` is
// CONTACT_EMAIL from src/config.js.
export const announcements = (discordUrl, contactEmail) => [
  {
    id: '2026-12-bank-900',
    title: '900 exam questions: a second full JAMB mock is new',
    body: 'Every subject now has 100 questions, with new topics such as sets, magnetism, evolution and local government. Sit another full mock and you’ll mostly see questions you haven’t met.',
    cta: { label: 'Open Exam prep', view: 'exams' },
  },
  {
    id: '2026-12-waec-theory',
    title: 'WAEC theory practice, marked by Neo',
    body: '24 written questions for Paper 2 in Maths, Physics, Chemistry, Biology, Economics and Government. Write your answer and Neo marks it against what an examiner looks for. In Exam prep, choose WAEC.',
    cta: { label: 'Open Exam prep', view: 'exams' },
  },
  {
    id: '2026-12-mark-theory',
    title: 'Neo marks your written answers',
    body: 'In a pack’s Theory tab, write your answer as you would in the exam and tap "Mark my answer". Neo gives you a score, says which points you got and missed, and what would earn more marks.',
  },
  {
    id: '2026-12-full-jamb',
    title: 'Sit a full JAMB practice mock',
    body: '180 questions in 2 hours, the same length as the real exam. Choose "Full exam" in Exam prep. Your answers are saved as you go, and it’s free.',
    cta: { label: 'Open Exam prep', view: 'exams' },
  },
  {
    id: '2026-12-exam-prep-arts',
    title: 'Exam prep: 500 questions, pick any topic',
    body: 'Literature and CRS are in, with more Biology, Economics and Government. The new question bank lets you choose a subject and practise one topic at a time, with every answer explained.',
    cta: { label: 'Try a mock', view: 'exams' },
  },
  {
    id: '2026-12-parent-result',
    title: 'Show your mock result at home',
    body: 'Finished a JAMB, WAEC or Post-UTME mock? Tap "Send result to a parent" to WhatsApp your score, each subject and what you’re working on. You choose who gets it.',
    cta: { label: 'Try a mock', view: 'exams' },
  },
  {
    id: '2026-12-exam-prep-weak',
    title: 'Missed it in the mock? Practise it',
    body: 'After a JAMB, WAEC or Post-UTME mock, tap "Practise these topics" for questions on just what you missed. There are 160 new questions in English, Maths, Physics and Chemistry, and each mock gives you ones you haven’t seen first.',
    cta: { label: 'Try a mock', view: 'exams' },
  },
  {
    id: '2026-12-exam-prep',
    title: 'Practise for JAMB, WAEC and Post-UTME',
    body: 'Know someone writing JAMB? Pick the subjects, sit a timed mock and get a score, with every answer explained and the topics to work on. Free, and no sign-up needed.',
    cta: { label: 'Try a mock', view: 'exams' },
  },
  {
    id: '2026-12-report-problem',
    title: 'Something wrong? Tell us',
    body: 'Spotted a mistake or got stuck? On the Me screen, tap Email us. Your phone’s email app opens with a short note to fill in, and it goes straight to the person who builds StudyPack.',
    cta: { label: 'Open Me', view: 'plans' },
    needs: contactEmail,
  },
  {
    id: '2026-12-back-arrow',
    title: 'A back arrow at the top',
    body: 'Tap the arrow beside the StudyPack logo to go back to the screen you were just on, instead of all the way Home.',
  },
  {
    id: '2026-12-course-colours',
    title: 'Each course has its own colour',
    body: 'Open a study pack and it takes its course’s colour, the same as its cover on Home, so you can tell courses apart at a glance.',
  },
  {
    id: '2026-12-sheets-everywhere',
    title: 'Menus your thumb can reach',
    body: 'On phones, your account menu, sign-in and every “Are you sure?” now slide up from the bottom of the screen. Swipe down to close them.',
  },
  {
    id: '2026-12-feel-settings',
    title: 'Turn off the buzz or the animations',
    body: 'Studying somewhere quiet? Turn off vibration, the pops and the page slides on the Me screen. Your choice stays on this phone.',
    cta: { label: 'Open settings', view: 'plans' },
  },
  {
    id: '2026-12-pack-search',
    title: 'Pack search that understands course codes',
    body: 'Search CHM101, chm 101 or CHEM 101 and get the same packs. If there is no pack for your course yet, you see the closest ones and can make your own from your notes.',
    cta: { label: 'Search the packs', view: 'explore' },
  },
  {
    id: '2026-12-skeletons',
    title: 'Faster-feeling loading',
    body: 'On slow data, the past-paper bank, the Pack library and opening a paper now show the page taking shape instead of a spinning wheel.',
    cta: { label: 'Open past questions', view: 'solve' },
  },
  {
    id: '2026-12-feel-done-by',
    title: 'Wins you can feel, and a finish time',
    body: 'Right answers, Got it and ticked-off tasks now pop with a little splash, and Android phones give a short buzz. The focus timer and mock exams also show the time you will be done by.',
    cta: { label: 'Try the focus timer', view: 'today' },
  },
  {
    id: '2026-12-share-nudge',
    title: 'Finished a paper? Pass it on',
    body: 'When you have been through every question of a paper you uploaded, StudyPack asks if you want to share it to the past-paper bank, so everyone taking that course can practise it. Once it is in the bank, your score link opens the paper for whoever taps it.',
    cta: { label: 'Past questions', view: 'solve' },
  },
  {
    id: '2026-12-exam-eve',
    title: 'Exam tomorrow? Home has your last-minute plan',
    body: 'The day before an exam, home leads with that course: your weak spots for it and one button to practise the weakest. Add your exam dates on the Today screen.',
    cta: { label: 'Add exam dates', view: 'today' },
  },
  {
    id: '2026-12-weak-topics-quiz',
    title: 'Quiz mistakes count too',
    body: 'Your weak topics on the Today screen now include quiz questions you got wrong in your packs. Tap Practise it for a quick round on just that topic.',
    cta: { label: 'See them', view: 'today' },
  },
  {
    id: '2026-12-weak-topics',
    title: 'See your weak topics',
    body: 'The Today screen now gathers the past-paper answers you marked Missed it by topic, most missed first, with the paper to try again and your pack to revise from.',
    cta: { label: 'See them', view: 'today' },
  },
  {
    id: '2026-12-home-exams',
    title: 'Your exams, counted down on home',
    body: 'Add your exam dates on the Today screen and home shows how many days are left for each, with a past paper to practise and your pack for that course one tap away.',
  },
  {
    id: '2026-12-paper-score-share',
    title: 'Show off your paper score',
    body: 'Mark every answer in a past paper Got it or Missed it and your score appears, with buttons to post it on X or send it on WhatsApp. Friends who tap it land on the same paper.',
  },
  {
    id: '2026-12-paper-marks',
    title: 'Got it or missed it?',
    body: 'After you check an answer in a past paper, tap Got it or Missed it. The bar shows your score, and when you finish, one tap takes you back through just the ones you missed.',
  },
  {
    id: '2026-12-papers-sync',
    title: 'Your papers follow you',
    body: 'Signed in, the answers you’ve checked in a past paper, and where you left off, now show on your other devices too. Start on your phone, carry on on a laptop.',
  },
  {
    id: '2026-12-pick-up',
    title: 'Pick up where you left off',
    body: 'Home now starts with the last pack or paper you had open. One tap takes you back, and papers remember which answers you’ve already checked.',
  },
  {
    id: '2026-12-paper-page',
    title: 'Papers are easier to work through',
    body: 'Open a paper and tap Start practising: it takes you to the next question you haven’t checked, and a bar shows how far you’ve got. Save, Share and Report sit just under it.',
  },
  {
    id: '2026-12-new-home',
    title: 'A new home screen',
    body: 'Signed in, home now opens on your packs and practice papers for your level, side by side. Swipe a row to see more, and tap the level to switch it.',
  },
  {
    id: '2026-12-practice-papers',
    title: 'Practice papers for your first-year courses',
    body: 'The past-paper bank now has practice papers for MTH, PHY, CHM, GST and more, with worked answers. They’re written by StudyPack, not real exams, so if you have a real paper, share it to the bank too.',
    cta: { label: 'Open the bank', view: 'solve' },
  },
  {
    id: '2026-12-get-started',
    title: 'Bring your coursemates: we’ll show them around',
    body: 'New students now get a short “Get started” list: make a pack, study for a few minutes, solve a past paper and join your class. About five minutes, and they’re set for the semester.',
  },
  {
    id: '2026-12-ask-paper-email',
    title: 'Can’t find your past paper? Ask for it',
    body: 'Search your course code in the past-paper bank. If nobody has shared it yet, tap “Ask for this paper”. Signed in? We’ll email you the moment a student shares it.',
    cta: { label: 'Search the bank', view: 'solve' },
  },
  {
    id: '2026-12-password',
    title: 'Sign in with a password',
    body: 'Tired of waiting for a code? Set a password from your account menu, or tick “Set a password” the next time you sign in with a code. Then your email and password are all you need.',
  },
  {
    id: '2026-12-follow-x',
    title: 'StudyPack is on X',
    body: 'Follow @studypackhq for study tips, new features first, and free packs for your courses before exams.',
    cta: { label: 'Follow on X', url: 'https://x.com/studypackhq' },
  },
  {
    id: '2026-12-class-winner',
    title: 'Post your class winner on Status',
    body: 'In a class, tap “Share the winner picture” for a picture of last week’s top three, ready for WhatsApp Status. Came top yourself? Show it off.',
    cta: { label: 'Open my classes', view: 'class' },
  },
  {
    id: '2026-12-class-nudge',
    title: 'Started a class? A ready message for the group',
    body: 'Your class page now has a message to post when it helps most: on Monday, who came top last week; before that, a reminder for classmates who missed the link. One tap to send on WhatsApp.',
    cta: { label: 'Open my classes', view: 'class' },
  },
  {
    id: '2026-12-mind-map',
    title: 'A mind map of every pack',
    body: 'Open a pack and tap Map: every module and key term on one screen, with lines showing how the topics connect. Tap a term for its meaning. Great for last-minute revision.',
    cta: { label: 'Open my library', view: 'library' },
  },
  {
    id: '2026-12-classes',
    title: 'Class leaderboards',
    body: 'Start a class for your course, share the link in your class group, and see who studies most each week. Focus time, quizzes and flashcards all earn points.',
    cta: { label: 'Start a class', view: 'class' },
  },
  {
    id: '2026-12-snap-question',
    title: 'Stuck on one question? Snap it',
    body: 'Take a photo of any question, from an assignment, a textbook or a past paper, or type it, and Neo solves it step by step in under a minute.',
    cta: { label: 'Snap a question', view: 'solve' },
  },
  {
    id: '2026-12-listen',
    title: 'Listen to your study guide',
    body: 'Tap Listen on any module and your phone reads it aloud: summary, key points, definitions and worked examples, at the speed you like. Free, and it doesn’t use data.',
  },
  {
    id: '2026-12-why-wrong',
    title: 'Got a quiz question wrong? Ask why',
    body: 'Tap “Why was I wrong?” under a wrong answer and Neo explains the mix-up from your own notes, with the page to look at and a line to help you remember.',
  },
  {
    id: '2026-12-paper-bank',
    title: 'The past-paper bank',
    body: 'Find past papers your coursemates already solved with Neo: search your course code. Solved one yourself? Share it so the next class can find it.',
    cta: { label: 'Find past papers', view: 'solve' },
  },
  {
    id: '2026-11-past-questions',
    title: 'Neo solves past questions',
    body: 'Snap or upload a past exam paper and Neo solves every question step by step, then shows which of your packs to revise each topic from.',
    cta: { label: 'Solve a paper', view: 'solve' },
  },
  {
    id: '2026-11-reminders',
    title: 'Daily reminders and a weekly progress email',
    body: 'Turn them on at the bottom of Today: one evening nudge about cards due, exams and your streak, and your week in an email every Sunday.',
    cta: { label: 'Open Today', view: 'today' },
  },
  {
    id: '2026-11-meet-neo',
    title: 'Meet Neo, your study tutor',
    body: 'Stuck on a lecture? Open a pack and tap Ask Neo. Neo has read your notes, explains in plain words, and shows you the exact page. On Library, Ask Neo works across all your packs.',
  },
  {
    id: '2026-11-share-streak',
    title: 'Show off your study streak',
    body: 'From a 2-day streak, share it on X or WhatsApp from Today. Friends who join through your link earn you free days.',
    cta: { label: 'Open Today', view: 'today' },
  },
  {
    id: '2026-11-study-sound',
    title: 'Rain, waves or brown noise while you focus',
    body: 'Pick a background sound in the focus timer on Today. It plays while your session runs, on every screen.',
    cta: { label: 'Open Today', view: 'today' },
  },
  {
    id: '2026-11-dark-mode',
    title: 'Dark mode for late-night revision',
    body: 'StudyPack now follows your phone’s dark mode. To switch yourself, tap the moon or sun at the top of the screen.',
  },
  {
    id: '2026-11-ask-library',
    title: 'Ask your whole library',
    body: 'Ask one question across all your study packs: what to revise first, how topics connect, or a quick quiz. Answers show which pack they come from.',
    cta: { label: 'Ask Neo', view: 'library' },
  },
  {
    id: '2026-11-progress-sync',
    title: 'Your progress now follows you',
    body: 'Sign in with the same account on your phone and laptop: your XP, streak, exam plan and flashcards stay in step on both.',
  },
  {
    id: '2026-11-exam-plan',
    title: 'Exam countdown and a daily plan',
    body: 'Add your exam dates on Today, and StudyPack plans what to study each day: cards to review, guides, quizzes and mock exams. +5 XP for every task done.',
    cta: { label: 'Add your exams', view: 'today' },
  },
  {
    id: '2026-11-due-today',
    title: 'Flashcards due today, from all your packs',
    body: 'The Today screen now lists the cards to review from every pack, so nothing slips before your exam.',
    cta: { label: 'Open Today', view: 'today' },
  },
  {
    id: '2026-11-semester-pass',
    title: 'Semester pass: 4 months of Pro for ₦25,000',
    body: 'One payment for the whole semester, ₦5,000 less than paying monthly. Your allowance refills every 30 days.',
    cta: { label: 'See plans', view: 'plans' },
  },
  {
    id: '2026-11-discord',
    title: 'Join the StudyPack Discord',
    body: 'Ask for a pack for your course, get help with a topic, and tell us what to build next.',
    cta: { label: 'Join the Discord', url: discordUrl },
    needs: discordUrl,
  },
  {
    id: '2026-11-share-score',
    title: 'Share your quiz score on X and WhatsApp',
    body: 'After a quiz, share your score or the pack. Friends who join through your link earn you free days.',
  },
]

const KEY = 'studypack.whatsNew.dismissed'

export function readDismissed(storage = globalThis.localStorage) {
  try {
    const ids = JSON.parse(storage?.getItem(KEY) ?? '[]')
    return Array.isArray(ids) ? ids : []
  } catch {
    return []
  }
}

export function dismiss(id, storage = globalThis.localStorage) {
  const ids = [...new Set([...readDismissed(storage), id])]
  try {
    storage?.setItem(KEY, JSON.stringify(ids))
  } catch {
    // Storage blocked: it just shows again next visit.
  }
  return ids
}

// The announcement to show, or null: the newest not yet dismissed, skipping
// ones that aren't set up and ones that link to the screen already open.
export function nextAnnouncement(dismissed, currentView, list) {
  return list.find((a) => !dismissed.includes(a.id) && (!('needs' in a) || a.needs) && a.cta?.view !== currentView) ?? null
}
