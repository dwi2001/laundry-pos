import type { ReactNode } from 'react'
import { Button } from './Button'
import { Modal } from './Modal'

export interface ResultState {
  ok: boolean
  title: string
  body: ReactNode
}

/** Modal konfirmasi hasil aksi ke server (berhasil / gagal). */
export function ResultModal({ result, onClose }: { result: ResultState | null; onClose: () => void }) {
  return (
    <Modal open={result !== null} title={result?.title ?? ''} onClose={onClose}>
      {result && (
        <div role={result.ok ? 'status' : 'alert'}>
          <div
            className={`mb-4 flex items-start gap-3 rounded-lg px-4 py-3 ${
              result.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'
            }`}
          >
            <span aria-hidden className="text-xl leading-none">{result.ok ? '✓' : '✕'}</span>
            <div className="min-w-0 flex-1 text-sm">{result.body}</div>
          </div>
          <Button className="w-full" variant={result.ok ? 'primary' : 'secondary'} onClick={onClose} autoFocus>
            {result.ok ? 'OK' : 'Kembali ke form'}
          </Button>
        </div>
      )}
    </Modal>
  )
}
