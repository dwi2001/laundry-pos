import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { inputClass } from '../../components/ui/styles'

interface Props {
  title: string | null
  submitting: boolean
  onSubmit: (note: string) => void
  onClose: () => void
}

/** Minta alasan sebelum mengubah status (komplain, batal, kerjakan ulang). Wajib/tidaknya dicek backend. */
export function NoteModal({ title, submitting, onSubmit, onClose }: Props) {
  const [note, setNote] = useState('')
  const close = () => {
    setNote('')
    onClose()
  }
  return (
    <Modal open={title !== null} title={title ?? ''} onClose={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit(note)
        }}
        className="space-y-4"
      >
        <label htmlFor="status-note" className="block text-sm font-medium text-slate-700">
          Alasan / catatan
        </label>
        <textarea
          id="status-note"
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          autoFocus
          className={inputClass}
        />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={close}>
            Batal
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Menyimpan…' : 'Simpan'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
