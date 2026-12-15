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
      className={
        // HP: bottom sheet menempel di bawah; layar lebar: kartu di tengah.
        'mx-0 mt-auto mb-0 w-full max-w-none rounded-t-3xl p-0 shadow-[var(--shadow-sheet)] backdrop:bg-slate-900/40 backdrop:backdrop-blur-[2px] ' +
        'sm:m-auto sm:w-[calc(100%-2rem)] sm:max-w-lg sm:rounded-3xl sm:shadow-2xl'
      }
    >
      {open && (
        <div className="max-h-[88dvh] overflow-y-auto px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:max-h-[85vh] sm:p-6">
          <div aria-hidden className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 id={titleId} className="text-lg font-semibold text-slate-900">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="-m-1 grid h-8 w-8 place-items-center rounded-full bg-slate-100 text-xl leading-none text-slate-500 transition hover:bg-slate-200 hover:text-slate-800"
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
