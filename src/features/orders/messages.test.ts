import { describe, expect, it } from 'vitest'
import type { OrderDetail } from '../../api/orders'
import { buildMessage, isOverdueForPickup } from './messages'

const detail = {
  summary: {
    order_number: 'LS-261209-004', received_at: '2026-12-09T07:30:00Z', customer_name: 'Budi',
    subtotal: 100000, discount: 0, total: 100000, paid: 40000, balance: 60000,
    estimated_done_on: '2026-12-11', is_express: false, public_token: 'abc',
  },
  notes: null,
  items: [
    { tag_code: 'LS-261209-004-A', item_type: 'Sneakers', brand: 'Nike', color: null, size: null, status: 'done',
      done_at: '2026-12-11T10:00:00Z', order_item_services: [] },
    { tag_code: 'LS-261209-004-B', item_type: 'Tas', brand: null, color: null, size: null, status: 'in_progress',
      done_at: null, order_item_services: [] },
  ],
  payments: [],
} as unknown as OrderDetail

const store = {
  name: 'busa.in', phone: '6281234567890', address: 'Jl. Mawar 1', timezone: 'Asia/Jakarta',
  paymentInfo: 'BCA 123 a.n. Busa', receiptFooter: null, waTemplates: {},
}
const now = new Date('2026-12-15T10:00:00Z')

describe('pesan WA', () => {
  it('siap diambil: hanya barang selesai, sisa tagihan & info pembayaran', () => {
    const text = buildMessage('ready', detail, store, 'https://app.test', now)
    expect(text).toContain('Pesanan *LS-261209-004* di *busa.in* sudah selesai dan siap diambil:\nA. Sneakers Nike\n')
    expect(text).not.toContain('B. Tas')
    expect(text).toContain('*Sisa tagihan: Rp 60.000*\nPembayaran: BCA 123 a.n. Busa')
    expect(text).toContain('Cek status: https://app.test/s/abc')
  })

  it('pengingat: lama menunggu; lunas → info pembayaran disembunyikan', () => {
    const paid = { ...detail, summary: { ...detail.summary, paid: 100000, balance: 0 } } as OrderDetail
    const text = buildMessage('reminder', paid, store, 'https://app.test', now)
    expect(text).toContain('selesai sejak Jum, 11 Des 2026 (4 hari)')
    expect(text).toContain('*Status: LUNAS*')
    expect(text).not.toContain('Pembayaran:')
  })

  it('template buatan owner dipakai; kosong → default', () => {
    const custom = { ...store, waTemplates: { ready: 'Hai {pelanggan}, {no_nota} siap ✨' } }
    expect(buildMessage('ready', detail, custom, 'https://app.test', now)).toBe('Hai Budi, LS-261209-004 siap ✨')
    expect(buildMessage('ready', detail, { ...store, waTemplates: { ready: '  ' } }, 'https://app.test', now)).toContain('siap diambil')
  })

  it('isOverdueForPickup memakai batas hari toko', () => {
    expect(isOverdueForPickup(detail, 3, now)).toBe(true)
    expect(isOverdueForPickup(detail, 7, now)).toBe(false)
  })
})
