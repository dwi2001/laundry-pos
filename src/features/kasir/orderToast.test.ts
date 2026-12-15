import { expect, it } from 'vitest'
import { orderToast } from './orderToast'

const result = { message: 'Order LS-1 tersimpan.', data: {} } as Parameters<typeof orderToast>[0]

it('order & foto berhasil → satu pesan sukses', () => {
  expect(orderToast(result, { uploaded: 3, failed: [] })).toEqual({ tone: 'success', message: 'Order LS-1 tersimpan. 3 foto terupload.' })
  expect(orderToast(result, { uploaded: 0, failed: [] })).toEqual({ tone: 'success', message: 'Order LS-1 tersimpan.' })
})

it('foto gagal sebagian → error menyebut barang yang gagal', () => {
  const t = orderToast(result, {
    uploaded: 1,
    failed: [{ letter: 'B', count: 2, reason: 'Gagal mengupload foto. Cek koneksi lalu coba lagi.' }],
  })
  expect(t.tone).toBe('error')
  expect(t.message).toBe(
    'Order LS-1 tersimpan. 1 foto terupload. Tapi 2 foto barang B gagal diupload (Gagal mengupload foto. Cek koneksi lalu coba lagi.). Tambahkan lagi dari halaman nota.',
  )
})
