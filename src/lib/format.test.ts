import { describe, expect, it } from 'vitest'
import { formatDate, formatPhone, formatRupiah, waLink } from './format'

describe('formatRupiah', () => {
  it('format ribuan Indonesia', () => {
    expect(formatRupiah(55000)).toBe('Rp 55.000')
    expect(formatRupiah(0)).toBe('Rp 0')
    expect(formatRupiah(null)).toBe('-')
  })
})

describe('formatPhone', () => {
  it('62 → 0 dengan pemisah', () => {
    expect(formatPhone('6281234567890')).toBe('0812-3456-7890')
    expect(formatPhone('628123456789')).toBe('0812-3456-789')
  })
})

describe('waLink', () => {
  it('encode pesan', () => {
    expect(waLink('6281234567890', 'Halo, #1 & 50%')).toBe('https://wa.me/6281234567890?text=Halo%2C%20%231%20%26%2050%25')
  })
})

describe('formatDate', () => {
  it('format tanggal Indonesia', () => {
    expect(formatDate('2026-12-12')).toMatch(/12 Des 2026/)
    expect(formatDate(null)).toBe('-')
  })
})
