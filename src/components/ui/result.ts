import type { ReactNode } from 'react'

export interface ResultState {
  ok: boolean
  /** Pesan dari backend (RpcResult.message atau Error.message), ditampilkan apa adanya. */
  message: string
  /** Rincian tambahan opsional, mis. data yang baru tersimpan. */
  details?: ReactNode
}

export const okResult = (message: string, details?: ReactNode): ResultState => ({ ok: true, message, details })

export const errorResult = (error: Error): ResultState => ({ ok: false, message: error.message })
