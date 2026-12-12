import { useId, useState } from 'react'
import BottomSheet from './BottomSheet.jsx'
import { Button } from './ui.jsx'

// "Are you sure?" as a bottom sheet on phones (a centred card on wider
// screens). `onConfirm` may be async: the button shows `busyLabel` until it
// finishes, then the sheet closes. If it throws, the sheet stays open and
// shows the error. `danger` makes the confirm button red.
export default function ConfirmSheet({ title, body, confirmLabel, busyLabel, cancelLabel = 'Cancel', icon, danger = false, onConfirm, onClose }) {
  const id = useId()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  return (
    <BottomSheet onClose={onClose} labelledBy={`${id}-title`} className="sm:p-6">
      <div className="pb-1">
        <h2 id={`${id}-title`} className="text-lg font-bold text-stone-900">
          {title}
        </h2>
        {body && <p className="mt-2 text-[15px] leading-relaxed text-stone-600 sm:text-sm">{body}</p>}
        {error && (
          <p className="mt-3 text-sm text-rose-700" role="alert">
            {error}
          </p>
        )}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" className="h-12 sm:h-10" disabled={busy} data-sheet-close>
            {cancelLabel}
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            icon={icon}
            className="h-12 sm:h-10"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              setError('')
              try {
                await onConfirm()
                setBusy(false)
                onClose()
              } catch (err) {
                setBusy(false)
                setError(err?.message || 'That didn’t work. Try again.')
              }
            }}
          >
            {busy && busyLabel ? busyLabel : confirmLabel}
          </Button>
        </div>
      </div>
    </BottomSheet>
  )
}
