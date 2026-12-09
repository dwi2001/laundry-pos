import { describe, expect, it } from 'vitest'
import type { OrderDetail } from '../../../api/orders'
import { encodeEscPos, type PrintLine } from '../../../lib/escpos'
import { buildItemTags, buildThermalReceipt } from './thermal'

const detail = {
  summary: {
    order_number: 'LS-261209-004', received_at: '2026-12-09T07:30:00Z', customer_name: 'Budi Santoso',
    subtotal: 285000, discount: 5000, total: 280000, paid: 50000, balance: 230000,
    estimated_done_on: '2026-12-11', is_express: true, public_token: 'abc123',
  },
  notes: 'Tali diganti baru',
  createdBy: 'Sari Wulandari',
  items: [
    { tag_code: 'LS-261209-004-A', item_type: 'Sneakers', brand: 'Nike', color: 'Putih', size: '42', status: 'queued',
      initial_condition: 'Sol menguning',
      order_item_services: [{ service_name: 'Deep Clean', line_total: 82500 }, { service_name: 'Unyellowing Sol', line_total: 112500 }] },
    { tag_code: 'LS-261209-004-B', item_type: 'Tas Ransel', brand: null, color: null, size: null, status: 'cancelled',
      initial_condition: null, order_item_services: [{ service_name: 'Cuci Tas Ransel', line_total: 90000 }] },
  ],
  payments: [],
} as unknown as OrderDetail

const store = { name: 'busa.in', phone: '6281234567890', address: 'Jl. Mawar 1', timezone: 'Asia/Jakarta' }
const r = (left: string, right: string, cols = 32) => left + ' '.repeat(cols - left.length - right.length) + right
const plain = (lines: PrintLine[]) => lines.flatMap((l) => (l.kind === 'text' ? [l.text] : []))

describe('buildThermalReceipt', () => {
  const lines = buildThermalReceipt(detail, store, 'https://app.test')
  const out = plain(lines)

  it('semua baris muat di kertas 58mm', () => {
    for (const l of lines) if (l.kind === 'text') expect(l.text.length).toBeLessThanOrEqual(l.big ? 16 : 32)
  })
  it('rincian, total & sisa rata kanan', () => {
    expect(out).toContain('WA 0812-3456-7890')
    expect(out).toContain(r('Kasir', 'Sari Wulandari'))
    expect(out).toContain('A. Sneakers Nike Putih 42')
    expect(out).toContain(r('  Deep Clean', 'Rp 82.500'))
    expect(out).toContain('B. Tas Ransel (BATAL)')
    expect(out).toContain(r('  Cuci Tas Ransel', '-'))
    expect(out).toContain(r('TOTAL', 'Rp 280.000'))
    expect(out).toContain(r('SISA', 'Rp 230.000'))
    expect(out).toContain('Estimasi selesai: Jum, 11 Des')
    expect(lines).toContainEqual({ kind: 'qr', data: 'https://app.test/s/abc123' })
    expect(lines.at(-1)).toEqual({ kind: 'cut' })
  })
  it('tanpa data kasir (akun dihapus) → baris Kasir tidak dicetak', () => {
    const anon = plain(buildThermalReceipt({ ...detail, createdBy: null }, store, 'x'))
    expect(anon.some((l) => l.startsWith('Kasir'))).toBe(false)
  })
  it('kertas 80mm: baris memenuhi 48 kolom', () => {
    const wide = buildThermalReceipt(detail, store, 'https://app.test', 48)
    const out = plain(wide)
    expect(out).toContain('-'.repeat(48))
    expect(out).toContain(r('TOTAL', 'Rp 280.000', 48))
    for (const l of wide) if (l.kind === 'text') expect(l.text.length).toBeLessThanOrEqual(l.big ? 24 : 48)
  })
  it('lunas dicetak besar', () => {
    const paid = buildThermalReceipt({ ...detail, summary: { ...detail.summary, balance: 0 } } as OrderDetail, store, 'x')
    expect(paid).toContainEqual(expect.objectContaining({ text: 'LUNAS', big: true }))
  })
  it('bisa di-encode ESC/POS (hanya ASCII)', () => {
    expect(Array.from(encodeEscPos(lines)).every((b) => b < 0x80 || b === 0)).toBe(true)
  })
})

describe('buildItemTags', () => {
  it('satu tag per barang aktif, kode besar + express', () => {
    const tags = buildItemTags(detail, store)
    expect(tags.filter((l) => l.kind === 'cut')).toHaveLength(1)
    expect(tags[0]).toMatchObject({ text: 'LS-261209-004-A', big: true, bold: true })
    const out = plain(tags)
    expect(out).toContain('*** EXPRESS ***')
    expect(out).toContain('Kondisi: Sol menguning')
    expect(out.join('\n')).not.toContain('Tas Ransel')
  })
})
