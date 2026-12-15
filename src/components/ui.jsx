// Shared UI building blocks, so every screen uses the same buttons and badges.
import { ChevronDown, GraduationCap } from 'lucide-react'
import { buttonClasses } from './buttonStyles.js'

export function Button({ variant, size, className, icon: Icon, children, ...props }) {
  return (
    <button type="button" className={buttonClasses({ variant, size, className })} {...props}>
      {Icon && <Icon className={size === 'lg' ? 'size-5' : 'size-4'} strokeWidth={2.25} aria-hidden />}
      {children}
    </button>
  )
}

const BADGE_TONES = {
  brand: 'bg-brand-50 text-brand-700 ring-brand-200/70',
  stone: 'bg-stone-100 text-stone-600 ring-stone-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  rose: 'bg-rose-50 text-rose-700 ring-rose-200',
}

export function Badge({ tone = 'stone', className = '', children, ...props }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${BADGE_TONES[tone]} ${className}`}
      {...props}
    >
      {children}
    </span>
  )
}

// `compact`: just the mark on phones, where the header is crowded ('narrow':
// only on the narrowest phones).
export function Logo({ compact = false }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-800 text-white shadow-brand">
        <GraduationCap className="size-5" strokeWidth={2.25} aria-hidden />
      </span>
      <span className={`text-lg font-bold tracking-tight text-stone-900 ${compact === 'narrow' ? 'max-[374px]:sr-only' : compact ? 'max-sm:sr-only' : ''}`}>StudyPack</span>
    </span>
  )
}

// A small uppercase label that sits above headings.
export function Eyebrow({ className = '', children }) {
  return <p className={`text-xs font-semibold uppercase tracking-[0.08em] text-brand-600 ${className}`}>{children}</p>
}

// A collapsible section built on <details>, so it's keyboard and screen-reader
// friendly without extra state.
export function Disclosure({ summary, children }) {
  return (
    <details className="group card overflow-hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-4 font-semibold text-stone-800 transition hover:bg-stone-50 [&::-webkit-details-marker]:hidden">
        {summary}
        <ChevronDown className="size-4 shrink-0 text-stone-500 transition duration-200 group-open:rotate-180" aria-hidden />
      </summary>
      <div className="border-t border-stone-100 p-2 sm:p-3 [&>section]:shadow-none [&>section]:ring-0">{children}</div>
    </details>
  )
}

// Skeleton placeholders: grey shapes where content is about to appear, so a
// slow network looks like it's loading the page rather than stuck.
export function SkeletonLine({ className = '' }) {
  return <span className={`skeleton block h-3 rounded-full ${className}`} aria-hidden />
}

// Rows like the past-paper list: an icon square and two lines.
export function SkeletonRows({ count = 4, label = 'Loading' }) {
  return (
    <ul className="space-y-2" role="status" aria-label={label}>
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="card flex items-center gap-4 p-4" aria-hidden>
          <span className="skeleton size-10 shrink-0 rounded-xl" />
          <span className="min-w-0 flex-1 space-y-2">
            <SkeletonLine className={i % 2 ? 'w-1/3' : 'w-2/5'} />
            <SkeletonLine className={i % 2 ? 'w-3/5 opacity-70' : 'w-1/2 opacity-70'} />
          </span>
        </li>
      ))}
    </ul>
  )
}

// Cards like the Pack library grid.
export function SkeletonCards({ count = 6, label = 'Loading' }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label={label}>
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="card flex flex-col p-5" aria-hidden>
          <span className="skeleton h-5 w-28 rounded-full" />
          <span className="mt-4 flex items-start gap-2.5">
            <span className="skeleton size-5 shrink-0 rounded-md" />
            <span className="flex-1 space-y-2">
              <SkeletonLine className={i % 3 === 1 ? 'w-2/3' : 'w-4/5'} />
              <SkeletonLine className="w-1/2 opacity-70" />
            </span>
          </span>
          <SkeletonLine className="mt-4 w-16 opacity-70" />
          <span className="mt-5 flex items-center gap-2">
            <span className="skeleton h-9 w-36 rounded-xl" />
            <span className="skeleton ml-auto size-9 rounded-xl" />
          </span>
        </li>
      ))}
    </ul>
  )
}

// A whole screen still loading: a heading, a few lines and some rows.
export function SkeletonPage({ label = 'Loading', rows = 3 }) {
  return (
    <div className="mx-auto max-w-3xl space-y-6" role="status" aria-label={label}>
      <div className="space-y-3" aria-hidden>
        <span className="skeleton block h-6 w-1/2 rounded-lg" />
        <SkeletonLine className="w-full opacity-70" />
        <SkeletonLine className="w-4/5 opacity-70" />
      </div>
      <div aria-hidden>
        <SkeletonRows count={rows} />
      </div>
    </div>
  )
}
