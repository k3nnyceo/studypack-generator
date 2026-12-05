import { Camera, ImageUp, Keyboard, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import NeoAvatar from './NeoAvatar.jsx'
import { Button } from './ui.jsx'

const MAX_TEXT = 4000

// "Snap one question" on the Past questions screen: a photo of the question
// (camera or gallery), or the question typed or pasted, with an optional note
// of which one when the photo shows several. onSolve({ file?, text, focus }).
export default function SnapQuestion({ online, onSolve }) {
  // The photo picked, and a URL to show it (freed when it changes or closes).
  const [photo, setPhoto] = useState(null) // { file, url }
  const file = photo?.file ?? null
  const preview = photo?.url ?? null
  const [typing, setTyping] = useState(false)
  const [text, setText] = useState('')
  const [focus, setFocus] = useState('')
  const camera = useRef(null)
  const gallery = useRef(null)

  useEffect(() => () => photo && URL.revokeObjectURL(photo.url), [photo])

  const pick = (e) => {
    const chosen = e.target.files?.[0]
    e.target.value = ''
    if (!chosen) return
    setPhoto({ file: chosen, url: URL.createObjectURL(chosen) })
    setTyping(false)
  }
  const reset = () => {
    setPhoto(null)
    setTyping(false)
    setText('')
    setFocus('')
  }
  const field = 'w-full rounded-xl bg-stone-50 px-3 text-[15px] text-stone-900 ring-1 ring-stone-200 outline-none focus:ring-2 focus:ring-brand-400'

  const inputs = (
    <>
      <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} onChange={pick} aria-hidden />
      <input ref={gallery} type="file" accept="image/jpeg,image/png,image/webp,image/*" className="sr-only" tabIndex={-1} onChange={pick} aria-hidden />
    </>
  )

  if (file) {
    return (
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          onSolve({ file, text: '', focus: focus.trim() })
        }}
      >
        {inputs}
        {preview && <img src={preview} alt="Your question" className="mx-auto max-h-72 rounded-xl object-contain ring-1 ring-stone-200" />}
        <label className="block text-sm font-semibold text-stone-700">
          Which question? <span className="font-normal text-stone-400">(if the photo shows more than one)</span>
          <input className={`${field} mt-1 h-11`} value={focus} onChange={(e) => setFocus(e.target.value)} placeholder="e.g. 3b" maxLength={100} />
        </label>
        <div className="flex flex-wrap justify-center gap-2">
          <Button type="submit" variant="primary" icon={Sparkles} disabled={!online}>
            Solve it
          </Button>
          <Button onClick={() => camera.current?.click()}>Retake</Button>
          <Button variant="ghost" onClick={reset}>
            Cancel
          </Button>
        </div>
      </form>
    )
  }

  if (typing) {
    return (
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (text.trim()) onSolve({ text: text.trim(), focus: '' })
        }}
      >
        <label className="block text-sm font-semibold text-stone-700">
          Type or paste the question
          <textarea
            className={`${field} mt-1 min-h-32 py-2.5`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={MAX_TEXT}
            autoFocus
            placeholder="e.g. A 2 Ω resistor carries a current of 3 A. Find the voltage across it."
          />
        </label>
        <div className="flex flex-wrap justify-center gap-2">
          <Button type="submit" variant="primary" icon={Sparkles} disabled={!online || !text.trim()}>
            Solve it
          </Button>
          <Button variant="ghost" onClick={reset}>
            Cancel
          </Button>
        </div>
      </form>
    )
  }

  return (
    <div className="flex flex-col items-center gap-4 text-center">
      {inputs}
      <NeoAvatar className="size-14 text-2xl" />
      <div>
        <p className="text-lg font-bold text-stone-900">Snap a question</p>
        <p className="mt-1 text-sm text-stone-500">From an assignment, a textbook or a past paper. Neo solves it step by step in under a minute.</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button variant="primary" icon={Camera} onClick={() => camera.current?.click()} disabled={!online}>
          Take a photo
        </Button>
        <Button icon={ImageUp} onClick={() => gallery.current?.click()} disabled={!online}>
          Choose a photo
        </Button>
        <Button variant="ghost" icon={Keyboard} onClick={() => setTyping(true)} disabled={!online}>
          Type it
        </Button>
      </div>
    </div>
  )
}
