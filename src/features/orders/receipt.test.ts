import { describe, expect, it } from 'vitest'
import type { OrderDetail } from '../../api/orders'
import { buildReceiptText } from './receipt'

const detail = {
  summary: {
    order_number: 'LS-261209-004', received_at: '2026-12-09T07:30:00Z', customer_name: 'Budi Santoso',
    subtotal: 285000, discount: 5000, total: 280000, paid: 50000, balance: 230000,
    estimated_done_on: '2026-12-11', is_express: true, public_token: 'abc123',
  },
  notes: 'Tali diganti baru',
  items: [
    { tag_code: 'LS-261209-004-A', item_type: 'Sneakers', brand: 'Nike', color: 'Putih', size: '42', status: 'queued',
      order_item_services: [{ service_name: 'Deep Clean', line_total: 82500 }, { service_name: 'Unyellowing Sol', line_total: 112500 }] },
    { tag_code: 'LS-261209-004-B', item_type: 'Tas Ransel', brand: null, color: null, size: null, status: 'cancelled',
      order_item_services: [{ service_name: 'Cuci Tas Ransel', line_total: 90000 }] },
  ],
  payments: [],
} as unknown as OrderDetail

const store = { name: 'busa.in', phone: null, address: 'Jl. Mawar 1', timezone: 'Asia/Jakarta' }

describe('buildReceiptText', () => {
  it('berisi rincian, total, sisa, estimasi & link status', () => {
    const text = buildReceiptText(detail, store, 'https://app.test')
    expect(text).toContain('*busa.in*\nJl. Mawar 1')
    expect(text).toContain('*Nota LS-261209-004*')
    expect(text).toMatch(/Tanggal: 9 Des 2026,? 14[.:]30/)
    expect(text).toContain('A. Sneakers Nike Putih 42\n   - Deep Clean: Rp 82.500\n   - Unyellowing Sol: Rp 112.500')
    expect(text).toContain('B. Tas Ransel (batal)')
    expect(text).toContain('Diskon: -Rp 5.000\n*Total: Rp 280.000*\nDibayar: Rp 50.000\n*Sisa tagihan: Rp 230.000*')
    expect(text).toContain('Estimasi selesai: Jum, 11 Des 2026 (Express)')
    expect(text).toContain('Catatan: Tali diganti baru')
    expect(text).toContain('https://app.test/s/abc123')
  })

  it('lunas & tanpa diskon', () => {
    const paid = { ...detail, notes: null, summary: { ...detail.summary, discount: 0, balance: 0, paid: 280000 } }
    const text = buildReceiptText(paid as OrderDetail, { ...store, address: null }, 'https://app.test')
    expect(text).toContain('*Status: LUNAS*')
    expect(text).not.toContain('Diskon')
    expect(text).not.toContain('Catatan')
  })
})
