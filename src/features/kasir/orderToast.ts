import type { OrderSummary } from '../../api/orders'
import type { RpcResult } from '../../api/rpc'
import type { PhotoOutcome } from './OrderForm'

/** Satu toast untuk order + foto: sukses bila semua berhasil, error menyebut bagian yang gagal. */
export function orderToast(result: RpcResult<OrderSummary>, photos: PhotoOutcome): { tone: 'success' | 'error'; message: string } {
  const uploaded = photos.uploaded ? ` ${photos.uploaded} foto terupload.` : ''
  if (photos.failed.length === 0) return { tone: 'success', message: `${result.message}${uploaded}` }
  const failed = photos.failed.map((f) => `${f.count} foto barang ${f.letter}`).join(', ')
  const reasons = [...new Set(photos.failed.map((f) => f.reason))].join(' ')
  return {
    tone: 'error',
    message: `${result.message}${uploaded} Tapi ${failed} gagal diupload (${reasons}). Tambahkan lagi dari halaman nota.`,
  }
}
