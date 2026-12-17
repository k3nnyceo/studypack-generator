// Vercel Routing Middleware. A shared pack link (/?pack=<id>), a shared
// streak or past-paper score (/?streak=…, /?score=…, src/lib/shareLinks.js), a class invite (/?class=<id>,
// src/lib/classes.js) or an Exam prep link (/?mock=jamb, src/lib/mockLinks.js) is served by
// api/pack-page.js, which puts that pack's title, description and picture in
// the page, so X and WhatsApp previews show the pack (or streak, or class). Everything else carries
// on to the static site as usual. (Static files are matched before rewrites in
// vercel.json, so a rewrite there can't do this for "/".)
import { next, rewrite } from '@vercel/functions'

export const config = { matcher: '/' }

export default function middleware(request) {
  const url = new URL(request.url)
  if (!['pack', 'streak', 'score', 'class', 'mock'].some((p) => url.searchParams.has(p))) return next()
  return rewrite(new URL(`/api/pack-page${url.search}`, url))
}
