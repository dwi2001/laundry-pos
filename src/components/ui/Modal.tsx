import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface Props {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
}

/**
 * Modal berbasis <dialog> native: fokus, ESC, dan backdrop ditangani browser.
 * Dirender lewat portal ke <body> agar form di dalam modal tidak bersarang di form halaman
 * (form bersarang = HTML tidak valid; submit-nya tidak jalan). Event submit juga dihentikan
 * di sini karena event React tetap merambat ke induk walau lewat portal.
 */
export function Modal({ open, title, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId() // unik: bisa ada 2 modal terbuka (mis. form + hasil simpan)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return createPortal(
    <dialog
      ref={ref}
      onClose={onClose}
      onSubmit={(e) => e.stopPropagation()}
      aria-labelledby={titleId}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-xl p-0 shadow-xl backdrop:bg-slate-900/50"
    >
      {open && (
        <div className="max-h-[85vh] overflow-y-auto p-5">
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 id={titleId} className="text-lg font-semibold text-slate-900">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="-m-1 rounded-lg p-1 text-2xl leading-none text-slate-400 hover:text-slate-700"
            >
              ×
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>,
    document.body,
  )
}
