import { Mail } from 'lucide-react'
import { CONTACT_EMAIL } from '../config.js'
import { deviceName, feedbackMailto } from '../lib/feedback.js'

// "Something wrong?" on the Me screen: opens the student's email app with a
// short report to fill in. Hidden until VITE_CONTACT_EMAIL is set.
export default function ReportProblem() {
  if (!CONTACT_EMAIL) return null
  const href = () =>
    feedbackMailto({
      email: CONTACT_EMAIL,
      device: deviceName(navigator.userAgent),
      // The app file's name changes with each update, so it says which version this is.
      version: new URL(import.meta.url).pathname.split('/').pop(),
      installed: window.matchMedia?.('(display-mode: standalone)').matches,
    })

  return (
    <section className="card px-5 py-4 sm:px-6" aria-labelledby="report-problem">
      <div className="flex items-center gap-4">
        <Mail className="size-5 shrink-0 text-brand-600" strokeWidth={2.25} aria-hidden />
        <div className="min-w-0 flex-1">
          <h2 id="report-problem" className="font-semibold text-stone-900">
            Something wrong or confusing?
          </h2>
          <p className="mt-0.5 text-sm text-stone-500">Tell us. It goes straight to the person who builds StudyPack.</p>
        </div>
      </div>
      <a
        href={`mailto:${CONTACT_EMAIL}`}
        onClick={(e) => {
          e.currentTarget.href = href()
        }}
        className="mt-3 inline-flex h-10 items-center gap-2 rounded-xl bg-brand-50 px-4 text-sm font-semibold text-brand-700 transition hover:bg-brand-100"
      >
        <Mail className="size-4" strokeWidth={2.25} aria-hidden />
        Email us
      </a>
    </section>
  )
}
