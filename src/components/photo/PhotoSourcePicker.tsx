import { useRef, type ChangeEvent } from 'react'
import { Modal } from '../ui/Modal'

interface Props {
  open: boolean
  title: string
  onClose: () => void
  onFiles: (files: File[]) => void
}

/**
 * Pilihan sumber foto: Kamera (langsung kamera belakang) atau Galeri (bisa pilih banyak).
 * Dipisah karena pemilih file Android baru sering tidak menawarkan kamera.
 */
export function PhotoSourcePicker({ open, title, onClose, onFiles }: Props) {
  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)

  const pick = (ref: typeof cameraRef) => {
    ref.current?.click()
    onClose()
  }
  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (files.length) onFiles(files)
  }

  return (
    <>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={onChange} />
      <input ref={galleryRef} type="file" accept="image/*" multiple hidden onChange={onChange} />
      <Modal open={open} title={title} onClose={onClose}>
        <div className="grid grid-cols-2 gap-3">
          <SourceButton icon="📷" label="Kamera" hint="Ambil foto sekarang" onClick={() => pick(cameraRef)} />
          <SourceButton icon="🖼️" label="Galeri" hint="Pilih dari HP (bisa banyak)" onClick={() => pick(galleryRef)} />
        </div>
      </Modal>
    </>
  )
}

function SourceButton({ icon, label, hint, onClick }: { icon: string; label: string; hint: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-2xl bg-slate-100/70 px-3 py-5 text-center transition hover:bg-brand/[0.07] hover:text-brand active:scale-[0.97]"
    >
      <span aria-hidden className="block text-3xl leading-none">
        {icon}
      </span>
      <span className="mt-2 block font-semibold">{label}</span>
      <span className="mt-0.5 block text-xs text-slate-500">{hint}</span>
    </button>
  )
}
