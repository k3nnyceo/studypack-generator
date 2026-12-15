import { ArrowLeft, BookOpen, FileText, Layers, Library, ListChecks, Moon, Network, PenLine, Plus, Sun, Timer, TrendingUp } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { clock } from '../lib/focus.js'
import { useTheme } from '../lib/theme.js'
import AccountMenu from './AccountMenu.jsx'
import { InstallButton } from './InstallApp.jsx'
import { Button, Logo } from './ui.jsx'

// Sticky top bar. Once a file is loaded it carries the Notes / Study guide /
// Flashcards / Quiz tabs, so the study views are always one click apart.
export default function AppHeader({
  view,
  onNavigate,
  onReset,
  hasNotes,
  guide,
  counts,
  libraryCount,
  user,
  showSignIn,
  onSignOut,
  billing,
  focusTimer,
}) {
  // The New button shows on these; on phones the logo drops its name to make room.
  const showNew = !['home', 'today', 'library', 'explore', 'exams', 'plans', 'stats', 'solve'].includes(view)
  const showTabs = !['home', 'today', 'library', 'explore', 'exams', 'plans', 'stats', 'solve', 'class'].includes(view) && (hasNotes || guide)

  const tabs = [
    hasNotes && { id: 'notes', label: 'Notes', short: 'Notes', icon: FileText },
    { id: 'guide', label: 'Study guide', short: 'Guide', icon: BookOpen },
    { id: 'flashcards', label: 'Flashcards', short: 'Cards', icon: Layers, count: counts.flashcards },
    { id: 'quiz', label: 'Quiz', short: 'Quiz', icon: ListChecks, count: counts.quiz },
    { id: 'map', label: 'Mind map', short: 'Map', icon: Network },
    // Only packs generated with theory questions have this tab.
    counts.theory > 0 && { id: 'theory', label: 'Theory', short: 'Theory', icon: PenLine, count: counts.theory },
    // The count is the number of weak topics, so it only shows when there are some.
    { id: 'progress', label: 'Progress', short: 'Topics', icon: TrendingUp, count: counts.weak || undefined, alert: true },
  ].filter(Boolean)

  // Publish the bar's height as --header-h so side panels (Ask Neo on desktop) can sit below it.
  const bar = useRef(null)
  useEffect(() => {
    const el = bar.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const root = document.documentElement
    const observer = new ResizeObserver(() => root.style.setProperty('--header-h', `${el.offsetHeight}px`))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // From lg up the tabs share one line with everything else, in a row capped at
  // max-w-6xl, so they keep their short names even on wide screens.
  return (
    <header ref={bar} className="sticky top-0 z-30 border-b border-stone-200/80 bg-white/75 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-3 xl:gap-x-6 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2">
          {view !== 'home' && <BackButton onHome={() => onNavigate('home')} />}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            aria-label="StudyPack home"
            className="-m-1 rounded-xl p-1 transition hover:opacity-85"
          >
            {/* Signed out, the Sign in button needs the room, or the bar wraps onto two lines. */}
            <Logo compact={showNew || (showSignIn && !user && (view === 'home' ? 'narrow' : true))} />
          </button>
        </div>

        {showTabs && (
          <nav
            aria-label="Study views"
            className="order-last w-full lg:order-none lg:mx-auto lg:w-auto"
          >
            <div role="tablist" className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-stone-100 p-1 ring-1 ring-stone-200/60 lg:inline-grid dark:bg-white/[0.04] dark:ring-white/10 lg:auto-cols-auto">
              {tabs.map((tab) => {
                const locked = tab.id !== 'notes' && !guide
                const active = view === tab.id
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    aria-selected={active}
                    disabled={locked}
                    title={locked ? 'Load a study guide to unlock this' : undefined}
                    onClick={() => onNavigate(tab.id)}
                    className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition duration-200 disabled:cursor-not-allowed disabled:opacity-40 md:px-4 lg:px-2.5 ${
                      active
                        ? 'bg-white text-stone-900 shadow-card ring-1 ring-stone-200/80 dark:bg-brand-500/20! dark:text-white dark:shadow-none dark:ring-brand-400/30'
                        : 'text-stone-600 hover:text-stone-900 dark:text-stone-500 dark:hover:text-white'
                    }`}
                  >
                    <tab.icon
                      className={`size-4 ${active ? 'text-brand-600 dark:text-brand-300' : ''}`}
                      strokeWidth={2.25}
                      aria-hidden
                    />
                    <span className="sm:hidden lg:inline">{tab.short}</span>
                    <span className="hidden sm:inline lg:hidden">{tab.label}</span>
                    {guide && tab.count !== undefined && (
                      <span
                        className={`hidden rounded-md px-1.5 py-0.5 text-[11px] leading-none font-bold tabular-nums sm:inline ${tab.alert ? '' : 'lg:hidden'} ${
                          tab.alert ? 'bg-rose-100 text-rose-700' : active ? 'bg-brand-100 text-brand-700' : 'bg-stone-200/70 text-stone-600'
                        }`}
                        title={tab.alert ? `${tab.count} weak topic${tab.count === 1 ? '' : 's'}` : undefined}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </nav>
        )}

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <InstallButton />
          {/* Today, with the focus timer's countdown while a session runs, and
              Library, side by side in one pill like the study tabs.
              On phones they're in the tab bar (BottomNav.jsx). */}
          <nav aria-label="Your study" className="hidden items-center gap-1 rounded-xl bg-stone-100/80 p-1 ring-1 ring-stone-200/60 md:flex dark:bg-white/[0.04] dark:ring-white/10">
          <button
            type="button"
            onClick={() => onNavigate('today')}
            aria-current={view === 'today' ? 'page' : undefined}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition ${
              view === 'today'
                ? 'bg-white text-stone-900 shadow-card ring-1 ring-stone-200/80 dark:bg-brand-500/20! dark:text-white dark:shadow-none dark:ring-brand-400/30'
                : focusTimer
                  ? 'bg-brand-600 text-white hover:bg-brand-700'
                  : 'text-stone-600 hover:bg-white/70 hover:text-stone-900 dark:text-stone-500 dark:hover:bg-white/[0.07] dark:hover:text-white'
            }`}
          >
            <Timer className={`size-4 ${view === 'today' ? 'text-brand-600 dark:text-brand-300' : ''}`} strokeWidth={2.25} aria-hidden />
            {focusTimer ? <span className="tabular-nums">{focusTimer.paused ? 'Paused' : clock(focusTimer.remainingMs)}</span> : <span className={showTabs ? 'sr-only xl:not-sr-only' : undefined}>Today</span>}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('library')}
            aria-current={view === 'library' ? 'page' : undefined}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition ${
              view === 'library'
                ? 'bg-white text-stone-900 shadow-card ring-1 ring-stone-200/80 dark:bg-brand-500/20! dark:text-white dark:shadow-none dark:ring-brand-400/30'
                : 'text-stone-600 hover:bg-white/70 hover:text-stone-900 dark:text-stone-500 dark:hover:bg-white/[0.07] dark:hover:text-white'
            }`}
          >
            <Library className={`size-4 ${view === 'library' ? 'text-brand-600 dark:text-brand-300' : ''}`} strokeWidth={2.25} aria-hidden />
            <span className={showTabs ? 'sr-only xl:not-sr-only' : undefined}>Library</span>
            {libraryCount > 0 && (
              <span className="rounded-md bg-stone-200/70 px-1.5 py-0.5 text-[11px] leading-none font-bold text-stone-600 tabular-nums">
                {libraryCount}
              </span>
            )}
          </button>
          </nav>
          {showNew && (
            <Button size="sm" icon={Plus} onClick={onReset}>
              New
            </Button>
          )}
          <ThemeToggle />
          {showSignIn && <AccountMenu user={user} onSignOut={onSignOut} billing={billing} onOpenPlans={() => onNavigate('plans')} onOpenStats={() => onNavigate('stats')} />}
        </div>
      </div>
    </header>
  )
}

// Light or dark (src/lib/theme.js).
function ThemeToggle() {
  const { dark, toggle } = useTheme()
  const Icon = dark ? Sun : Moon
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode'
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className="flex size-9 shrink-0 items-center justify-center rounded-full text-stone-500 ring-1 ring-stone-200 transition hover:bg-stone-100 hover:text-stone-900"
    >
      <Icon className="size-[18px]" strokeWidth={2.25} aria-hidden />
    </button>
  )
}

// Back to the previous StudyPack screen (App.jsx's navigate counts them), or
// home when this visit started here, rather than leaving StudyPack.
function BackButton({ onHome }) {
  return (
    <button
      type="button"
      onClick={() => (window.history.state?.depth > 0 ? window.history.back() : onHome())}
      aria-label="Back"
      title="Back"
      className="flex size-9 shrink-0 items-center justify-center rounded-full text-stone-600 ring-1 ring-stone-200 transition hover:bg-stone-100 hover:text-stone-900 active:scale-95"
    >
      <ArrowLeft className="size-[18px]" strokeWidth={2.25} aria-hidden />
    </button>
  )
}
