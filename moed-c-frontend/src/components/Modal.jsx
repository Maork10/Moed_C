import { useEffect, useRef } from 'react'
import { useLanguage } from '../lib/i18n'

export default function Modal({ title, onClose, children }) {
  const { t } = useLanguage()
  const ref = useRef(null)

  // The native dialog keeps the focus inside and closes with Escape.
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref} aria-label={title}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-3xl p-0 text-night backdrop:bg-night/70"
    >
      <div className="p-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-2xl font-extrabold">{title}</h2>
          <button type="button" onClick={onClose} aria-label={t.close} className="btn -me-2 w-11 px-0 text-2xl hover:bg-line">×</button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
