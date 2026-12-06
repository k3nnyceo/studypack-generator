// Vercel Function for shared pack, streak and class links: the page (/?pack=<id>, sent here by
// middleware.js) and its preview picture (?image=1). One function for both,
// because the Hobby plan allows 12 per deployment. The logic lives in
// server/packPage.js, shared with the local dev server.
import { getDefaults } from '../server/billing.js'
import { classStoreFromEnv } from '../server/classes.js'
import { handleOgImage, handlePackPage } from '../server/packPage.js'

let classStore
export default async function handler(req, res) {
  if (classStore === undefined) classStore = classStoreFromEnv()
  const wantsImage = new URL(req.url, 'http://localhost').searchParams.has('image')
  await (wantsImage ? handleOgImage : handlePackPage)(req, res, { store: getDefaults().store, classStore })
}
