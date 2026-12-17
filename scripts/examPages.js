// Writes the exam pages search engines can list (src/lib/examPages.js) into
// dist/ after the build (npm run build).
import { writeFileSync } from 'node:fs'
import { EXAM_PAGES, examPageHtml } from '../src/lib/examPages.js'

const SITE = (process.env.SITE_URL || 'https://studypack-generator.vercel.app').replace(/\/+$/, '')
for (const [exam, page] of Object.entries(EXAM_PAGES)) writeFileSync(new URL(`../dist${page.path}`, import.meta.url), examPageHtml(exam, SITE))
console.log(`exam pages: ${Object.values(EXAM_PAGES).map((p) => p.path).join(', ')}`)
