// Feature flags, read from Vite env vars at build time (see .env.example).

// When true, the extracted-notes screen offers "Generate with Claude", which
// calls the API server (server/studyGuide.js). Off by default: study guides are
// pasted in as JSON instead, so no Claude API key or API cost is needed.
export const AI_GENERATION_ENABLED = import.meta.env.VITE_ENABLE_AI_GENERATION === 'true'

// The Google OAuth client id for "Sign in with Google" (public by design).
// When set, students can sign in to generate study packs (required for AI
// generation) and to sync their library across devices.
export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''
export const SIGN_IN_ENABLED = Boolean(GOOGLE_CLIENT_ID)

// Apple's Services ID for "Sign in with Apple" (public, like Google's). Unset:
// no Apple button. Setting it up needs an Apple Developer account (RUNBOOK.md).
export const APPLE_CLIENT_ID = import.meta.env.VITE_APPLE_CLIENT_ID ?? ''

// Where "Something wrong?" emails from the Me screen go. Unset: no link.
export const CONTACT_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(import.meta.env.VITE_CONTACT_EMAIL ?? '') ? import.meta.env.VITE_CONTACT_EMAIL : ''

// StudyPack on X: the footer, the account menu and after a rating.
export const X_URL = 'https://x.com/studypackhq'

// StudyPack's Discord invite link (https://discord.gg/…). When set, "Join our
// Discord" shows in the footer, the account menu and after a rating.
export const DISCORD_URL = /^https:\/\/(discord\.gg|discord\.com\/invite)\//.test(import.meta.env.VITE_DISCORD_URL ?? '')
  ? import.meta.env.VITE_DISCORD_URL
  : ''
