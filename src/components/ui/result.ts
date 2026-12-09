import type { ReactNode } from 'react'

export interface ResultState {
  ok: boolean
  /** Pesan dari backend (RpcResult.message atau Error.message), ditampilkan apa adanya. */
  message: string
  /** Rincian tambahan opsional, mis. data yang baru tersimpan. */
  details?: ReactNode
  /** Label tombol tutup; default "OK" (berhasil) / "Kembali ke form" (gagal). */
  closeLabel?: string
}

export const okResult = (message: string, details?: ReactNode): ResultState => ({ ok: true, message, details })

export const errorResult = (error: Error, extra?: Pick<ResultState, 'details' | 'closeLabel'>): ResultState => ({
  ok: false,
  message: error.message,
  ...extra,
})
