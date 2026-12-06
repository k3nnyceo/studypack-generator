import { BookOpen, Maximize2, Minus, Plus, Share2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { boundsOf, buildMap, curve, fitView, moduleBox, termBox } from '../lib/mindMap.js'
import { mapFileName, mapPng } from '../lib/mindMapImage.js'
import { Button } from './ui.jsx'

// The mind map of a pack (src/lib/mindMap.js): the topic in the middle, a
// branch per module, its key terms around it, and dashed lines where a term
// turns up in another module. Tap a module to zoom in on it, a term for its
// meaning; drag to move, pinch (or Ctrl + scroll) to zoom. `onOpenModule(index)` opens
// the study guide at that module. Share makes a picture of the whole map
// (src/lib/mindMapImage.js) and offers it to the phone's share sheet, with
// `shareUrl` (a link to StudyPack); where that can't take files, it downloads.
//
// Colours come from the palettes dark mode already remaps (index.css), so the
// map follows the theme. Class names are written out in full for Tailwind.
const PALETTE = [
  { box: 'fill-brand-50 stroke-brand-500', line: 'stroke-brand-400', term: 'stroke-brand-300', dot: 'bg-brand-500' },
  { box: 'fill-amber-50 stroke-amber-500', line: 'stroke-amber-400', term: 'stroke-amber-300', dot: 'bg-amber-500' },
  { box: 'fill-emerald-50 stroke-emerald-500', line: 'stroke-emerald-400', term: 'stroke-emerald-300', dot: 'bg-emerald-500' },
  { box: 'fill-sky-50 stroke-sky-500', line: 'stroke-sky-400', term: 'stroke-sky-300', dot: 'bg-sky-500' },
  { box: 'fill-rose-50 stroke-rose-500', line: 'stroke-rose-400', term: 'stroke-rose-300', dot: 'bg-rose-500' },
  { box: 'fill-orange-50 stroke-orange-500', line: 'stroke-orange-400', term: 'stroke-orange-300', dot: 'bg-orange-500' },
]
const colour = (i) => PALETTE[i % PALETTE.length]

export default function MindMap({ guide, onOpenModule, shareUrl }) {
  const frame = useRef(null)
  const [size, setSize] = useState({ width: 360, height: 480 })
  // On a tall frame (a phone), the circle becomes an oval that fills it.
  const stretch = Math.round(Math.min(Math.max(size.height / size.width, 1), 1.8) * 10) / 10
  const map = useMemo(() => buildMap(guide, { stretch }), [guide, stretch])
  const [view, setView] = useState(() => fitView(map.bounds, 360, 480))
  const target = useRef(null)
  const [focus, setFocus] = useState(null) // module index
  const [picked, setPicked] = useState(null) // term id

  // The frame's size, to fit the map in it.
  useEffect(() => {
    const el = frame.current
    if (!el) return
    const measure = () => setSize({ width: el.clientWidth, height: el.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Glide to a new view.
  const animate = (to) => {
    target.current = to
    let from = null
    let start = null
    const step = (now) => {
      if (target.current !== to) return
      start ??= now
      setView((current) => {
        from ??= current
        const t = Math.min(1, (now - start) / 380)
        const e = 1 - (1 - t) ** 3
        return { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, w: from.w + (to.w - from.w) * e, h: from.h + (to.h - from.h) * e }
      })
      if (now - start < 380) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }
  const fitAll = () => animate(fitView(map.bounds, size.width, size.height))
  const focusOn = (index) => {
    setFocus(index)
    const nodes = [map.modules[index], ...map.terms.filter((t) => t.module === index)]
    animate(fitView(boundsOf(nodes, 85), size.width, size.height))
  }

  // Refit when the frame changes size or another pack opens.
  const fitted = useRef(null)
  useEffect(() => {
    const key = `${size.width}x${size.height}:${stretch}:${guide.title}`
    if (fitted.current === key) return
    fitted.current = key
    target.current = null
    setView(fitView(map.bounds, size.width, size.height))
  }, [size, map, stretch, guide.title])

  // Dragging and pinching. A press that moves less than 6px is a tap.
  const pointers = useRef(new Map())
  const moved = useRef(false)
  const toMap = (dx, dy) => ({ dx: (dx * view.w) / size.width, dy: (dy * view.h) / size.height })
  const zoomBy = (factor, cx = size.width / 2, cy = size.height / 2) => {
    target.current = null
    setView((v) => {
      const w = Math.min(Math.max(v.w * factor, 160), map.bounds.w * 3)
      const f = w / v.w
      const px = v.x + (cx / size.width) * v.w
      const py = v.y + (cy / size.height) * v.h
      return { x: px - (px - v.x) * f, y: py - (py - v.y) * f, w, h: v.h * f }
    })
  }
  const onPointerDown = (e) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY })
    moved.current = false
  }
  const onPointerMove = (e) => {
    const p = pointers.current.get(e.pointerId)
    if (!p) return
    if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 6) moved.current = true
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      const before = Math.hypot(a.x - b.x, a.y - b.y)
      p.x = e.clientX
      p.y = e.clientY
      const after = Math.hypot(a.x - b.x, a.y - b.y)
      const rect = frame.current.getBoundingClientRect()
      if (after > 0) zoomBy(before / after, (a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top)
      return
    }
    const { dx, dy } = toMap(e.clientX - p.x, e.clientY - p.y)
    p.x = e.clientX
    p.y = e.clientY
    if (!moved.current) return
    target.current = null
    setView((v) => ({ ...v, x: v.x - dx, y: v.y - dy }))
  }
  const onPointerUp = (e) => pointers.current.delete(e.pointerId)
  useEffect(() => {
    const el = frame.current
    if (!el) return
    // Ctrl + wheel (and a trackpad pinch, which sends it) zooms; a plain
    // wheel scrolls the page as usual.
    const onWheel = (e) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      zoomBy(e.deltaY > 0 ? 1.12 : 1 / 1.12, e.clientX - rect.left, e.clientY - rect.top)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  })
  // Taps on nodes, ignored at the end of a drag.
  function onTap(e, fn) {
    e.stopPropagation()
    if (!moved.current) fn()
  }
  function onKey(e, fn) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      fn()
    }
  }

  const [sharing, setSharing] = useState('') // '' | 'busy' | 'saved' | error message
  async function share() {
    setSharing('busy')
    try {
      const file = new File([await mapPng(guide, { site: new URL(shareUrl ?? window.location.origin).host })], mapFileName(guide), { type: 'image/png' })
      const text = `Mind map of ${map.root.label}, made with StudyPack. Make one from your own notes: ${shareUrl ?? window.location.origin}`
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text })
        setSharing('')
      } else {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(file)
        a.download = file.name
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 10000)
        setSharing('saved')
      }
    } catch (err) {
      // Closing the share sheet isn't an error.
      setSharing(err?.name === 'AbortError' ? '' : 'Couldn’t make the picture. Please try again.')
    }
  }

  const term = picked ? map.terms.find((t) => t.id === picked) : null
  const termLinks = term ? map.links.filter((l) => l.term === term.id).map((l) => l.module) : []
  const dim = (i) => focus !== null && focus !== i
  const shownLinks = map.links.filter((l) => {
    const t = map.terms.find((x) => x.id === l.term)
    return focus === null || t.module === focus || l.module === focus
  })

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl font-extrabold tracking-tight text-stone-900">Mind map</h2>
          <p className="mt-1 text-sm text-stone-500">Tap a module to zoom in and a term for its meaning. Dashed lines show where a term comes up in another module.</p>
        </div>
        <Button icon={Share2} onClick={share} disabled={sharing === 'busy'}>
          {sharing === 'busy' ? 'Making the picture…' : 'Share as a picture'}
        </Button>
      </div>
      {sharing && sharing !== 'busy' && (
        <p className={`text-sm ${sharing === 'saved' ? 'text-emerald-700' : 'text-red-700'}`} role="status">
          {sharing === 'saved' ? 'Saved to your downloads. Post it in your class group or on your Status.' : sharing}
        </p>
      )}

      <div className="card relative overflow-hidden">
        <div
          ref={frame}
          className="h-[68vh] max-h-[720px] min-h-[420px] w-full cursor-grab touch-none select-none active:cursor-grabbing"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onClick={(e) =>
            onTap(e, () => {
              setPicked(null)
              if (focus !== null) {
                setFocus(null)
                fitAll()
              }
            })
          }
        >
          <svg viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} className="size-full" role="group" aria-label={`Mind map of ${map.root.label}`}>
            {/* Branches: the topic to each module, each module to its terms. */}
            {map.modules.map((m) => (
              <g key={`b${m.index}`} className={`transition-opacity duration-300 ${dim(m.index) ? 'opacity-20' : ''}`}>
                <path d={curve(map.root, m, -0.15)} className={`fill-none ${colour(m.index).line}`} strokeWidth={5} strokeLinecap="round" />
                {map.terms
                  .filter((t) => t.module === m.index)
                  .map((t) => (
                    <path key={t.id} d={curve(m, t, 0.05)} className={`fill-none ${colour(m.index).term}`} strokeWidth={2} />
                  ))}
              </g>
            ))}
            {/* Links between a term and another module that mentions it. */}
            {shownLinks.map((l) => {
              const t = map.terms.find((x) => x.id === l.term)
              const strong = focus !== null || picked === t.id
              return (
                <path
                  key={`${l.term}-${l.module}`}
                  d={curve(t, map.modules[l.module], 0.55)}
                  className={`fill-none ${colour(t.module).line} transition-opacity ${strong ? 'opacity-90' : 'opacity-40'}`}
                  strokeWidth={strong ? 2.5 : 1.5}
                  strokeDasharray="6 6"
                />
              )
            })}
            {/* Terms. */}
            {map.terms.map((t) => {
              const b = termBox(t)
              return (
                <g
                  key={t.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`${t.label}: show its meaning`}
                  className={`cursor-pointer outline-none transition-opacity duration-300 ${dim(t.module) ? 'opacity-20' : ''}`}
                  onClick={(e) => onTap(e, () => setPicked(t.id))}
                  onKeyDown={(e) => onKey(e, () => setPicked(t.id))}
                >
                  <rect
                    x={t.x - b.w / 2}
                    y={t.y - b.h / 2}
                    width={b.w}
                    height={b.h}
                    rx={b.h / 2 > 18 ? 12 : b.h / 2}
                    className={`fill-stone-50 ${picked === t.id ? colour(t.module).box.split(' ')[1] : colour(t.module).term}`}
                    strokeWidth={picked === t.id ? 3 : 1.5}
                  />
                  {t.lines.map((line, i) => (
                    <text key={i} x={t.x} y={t.y + (i - (t.lines.length - 1) / 2) * 16 + 4.5} textAnchor="middle" className="fill-stone-700 text-[13px] font-medium">
                      {line}
                    </text>
                  ))}
                </g>
              )
            })}
            {/* Modules. */}
            {map.modules.map((m) => {
              const b = moduleBox(m)
              return (
                <g
                  key={`m${m.index}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`Module ${m.index + 1}: ${m.label}. Zoom in`}
                  className={`cursor-pointer outline-none transition-opacity duration-300 ${dim(m.index) ? 'opacity-30' : ''}`}
                  onClick={(e) => onTap(e, () => focusOn(m.index))}
                  onKeyDown={(e) => onKey(e, () => focusOn(m.index))}
                >
                  <rect x={m.x - b.w / 2} y={m.y - b.h / 2} width={b.w} height={b.h} rx={14} className={colour(m.index).box} strokeWidth={2.5} />
                  {m.lines.map((line, i) => (
                    <text key={i} x={m.x} y={m.y + (i - (m.lines.length - 1) / 2) * 18 + 5} textAnchor="middle" className="fill-stone-900 text-[15px] font-bold">
                      {line}
                    </text>
                  ))}
                </g>
              )
            })}
            {/* The topic. */}
            <g>
              <circle cx={0} cy={0} r={96} className="fill-brand-600" />
              {map.root.lines.map((line, i) => (
                <text key={i} x={0} y={(i - (map.root.lines.length - 1) / 2) * 19 + 6} textAnchor="middle" className="fill-white text-[16px] font-extrabold">
                  {line}
                </text>
              ))}
            </g>
          </svg>
        </div>
        <div className="absolute top-3 right-3 flex flex-col gap-1.5">
          <MapButton icon={Plus} label="Zoom in" onClick={() => zoomBy(1 / 1.35)} />
          <MapButton icon={Minus} label="Zoom out" onClick={() => zoomBy(1.35)} />
          <MapButton
            icon={Maximize2}
            label="Show the whole map"
            onClick={() => {
              setFocus(null)
              fitAll()
            }}
          />
        </div>
          {term && (
            <section className="absolute inset-x-3 bottom-3 max-h-[55%] overflow-y-auto rounded-2xl bg-stone-50 p-4 shadow-card-hover ring-1 ring-stone-200" aria-live="polite" onPointerDown={(e) => e.stopPropagation()}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-xs font-semibold text-stone-500">
                    <span className={`size-2.5 rounded-full ${colour(term.module).dot}`} aria-hidden />
                    Module {term.module + 1}: {map.modules[term.module].label}
                  </p>
                  <p className="mt-1 text-lg font-bold text-stone-900">{term.label}</p>
                </div>
                <button type="button" aria-label="Close" onClick={() => setPicked(null)} className="rounded-lg p-1 text-stone-400 hover:bg-stone-100">
                  <X className="size-4" aria-hidden />
                </button>
              </div>
              <p className="mt-2 leading-relaxed text-stone-700">{term.definition}</p>
              {termLinks.length > 0 && (
                <p className="mt-3 text-sm text-stone-500">
                  Also comes up in:{' '}
                  {termLinks.map((i, n) => (
                    <span key={i}>
                      {n > 0 && ', '}
                      <button type="button" className="font-semibold text-brand-700 hover:underline" onClick={() => focusOn(i)}>
                        {map.modules[i].label}
                      </button>
                    </span>
                  ))}
                </p>
              )}
              <Button size="sm" icon={BookOpen} className="mt-4" onClick={() => onOpenModule(term.module)}>
                Read this module
              </Button>
            </section>
          )}
      </div>

      <nav aria-label="Modules on the map" className="flex flex-wrap gap-2">
        {map.modules.map((m) => (
          <button
            key={m.index}
            type="button"
            onClick={() => focusOn(m.index)}
            className={`inline-flex max-w-full items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold ring-1 transition ${focus === m.index ? 'bg-brand-600 text-white ring-brand-600' : 'bg-stone-50 text-stone-700 ring-stone-200 hover:bg-stone-50'}`}
          >
            <span className={`size-2.5 shrink-0 rounded-full ${colour(m.index).dot}`} aria-hidden />
            <span className="truncate">
              {m.index + 1}. {m.label}
            </span>
          </button>
        ))}
      </nav>
    </div>
  )
}

function MapButton({ icon: Icon, label, onClick }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="grid size-10 place-items-center rounded-xl bg-stone-50 text-stone-700 shadow-card ring-1 ring-stone-200 hover:bg-stone-100">
      <Icon className="size-4" aria-hidden />
    </button>
  )
}
