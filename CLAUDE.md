# How to work on StudyPack

## Workflow
- Build features and commit them locally. Push only when I say "push it" in that turn.
- Ask before anything outward-facing: posting, emailing, changing live settings, payments.
- Another session may share this folder. Commit only the files you changed; never stash, reset or switch branches.
- Stop only the processes you started.
- After a push, check the live site serves the new build and tell me when it's up.
- When I ask "what's next?", give a short ranked list with your pick first, plus what's still on my side.

## Secrets and privacy
- Never print, paste or ask for keys. .env stays gitignored.
- Never put my email or personal details in external requests.

## Project facts
- Live: studypack-generator.vercel.app. Repo k3nnyceo/studypack-generator, Vercel team swift-pos1.
- Vercel Hobby plan, already at the 12-function limit: add new endpoints inside existing api/ functions (e.g. library.js), never new files in api/.
- Stack: React 19, Vite, Tailwind v4, Vercel functions in api/ sharing server/, Upstash Redis (memory store locally).
- Users are Nigerian university students, mostly on phones. Design for mobile first, Lagos time, naira.

## Code style
- No semicolons, single quotes, long lines (~160). Don't run Prettier on existing files.
- Run `npx oxlint src server`, `npm test` and `npx vite build` before committing. New test files go in the package.json test script.
- Tests must not depend on untracked folders (study-packs/, promo/).
- Each new feature gets a What's new card (src/lib/whatsNew.js), and a privacy.html update if it stores or shows new data.

## Local testing
- Launch configs: api-env (port 8787), rec-ai (5196, AI on). Email sign-in codes print in the API log.
- Check UI changes in the browser at phone size (375px) and in dark mode.
- Reel recording kit: scratchpad rec/ folder (kit.mjs). Headless Chrome here lacks some emoji.

## Writing
- Plain, short replies. Say what was tested and what wasn't.
