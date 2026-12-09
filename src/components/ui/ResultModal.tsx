import type { ReactNode } from 'react'
import { Button } from './Button'
import { Modal } from './Modal'

export interface ResultState {
  ok: boolean
  /** Pesan dari backend (RpcResult.message atau Error.message), ditampilkan apa adanya. */
  message: string
  /** Rincian tambahan opsional, mis. data yang baru tersimpan. */
  details?: ReactNode
}

/** Modal hasil aksi ke server (berhasil / gagal). */
export function ResultModal({ result, onClose }: { result: ResultState | null; onClose: () => void }) {
  return (
    <Modal open={result !== null} title={result?.ok ? 'Berhasil' : 'Gagal'} onClose={onClose}>
      {result && (
        <div role={result.ok ? 'status' : 'alert'}>
          <div
            className={`mb-4 flex items-start gap-3 rounded-lg px-4 py-3 ${
              result.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'
            }`}
          >
            <span aria-hidden className="text-xl leading-none">
              {result.ok ? '✓' : '✕'}
            </span>
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-medium">{result.message}</p>
              {result.details && <div className="mt-2">{result.details}</div>}
            </div>
          </div>
          <Button className="w-full" variant={result.ok ? 'primary' : 'secondary'} onClick={onClose} autoFocus>
            {result.ok ? 'OK' : 'Kembali ke form'}
          </Button>
        </div>
      )}
    </Modal>
  )
}
