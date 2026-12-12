import { Smartphone, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { buzz, readFeel, writeFeel } from '../lib/feel.js'

// Settings on the Me screen: turn off the buzz on wins and misses, or the
// animations (pops, splashes, page slides, loading shimmer). Kept on this device.
export default function FeelSettings() {
  const [feel, setFeel] = useState(readFeel)
  const canBuzz = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'

  function toggle(key) {
    // From what's stored, not this render's state, so two quick taps both count.
    const now = readFeel()
    const next = writeFeel({ ...now, [key]: !now[key] })
    setFeel(next)
    if (key === 'buzz' && next.buzz) buzz('success')
  }

  return (
    <section className="card divide-y divide-stone-100 px-5 sm:px-6" aria-labelledby="feel-settings">
      <h2 id="feel-settings" className="py-4 font-bold text-stone-900">
        Settings
      </h2>
      <Row
        icon={Smartphone}
        title="Vibration"
        text={canBuzz ? 'A short buzz on right answers, Got it and ticked tasks.' : 'A short buzz on wins. This phone or browser doesn’t let websites vibrate.'}
        on={feel.buzz}
        onToggle={() => toggle('buzz')}
      />
      <Row icon={Sparkles} title="Animations" text="Pops, splashes, page slides and loading shimmer." on={feel.motion} onToggle={() => toggle('motion')} />
    </section>
  )
}

function Row({ icon: Icon, title, text, on, onToggle }) {
  return (
    <div className="flex items-center gap-4 py-4">
      <Icon className="size-5 shrink-0 text-brand-600" strokeWidth={2.25} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-stone-900">{title}</p>
        <p className="text-sm text-stone-500">{text}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={title}
        onClick={onToggle}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? 'bg-brand-600' : 'bg-stone-300'}`}
      >
        {/* Always white, also in dark mode (where bg-white turns dark). */}
        <span className={`absolute top-1 left-1 size-5 rounded-full shadow transition-transform ${on ? 'translate-x-5' : ''}`} style={{ background: '#fff' }} aria-hidden />
      </button>
    </div>
  )
}
