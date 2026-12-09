import { describe, expect, it } from 'vitest'
import { addDaysInZone, formatDate, lineTotal, quoteOrder, serviceDays } from './pricing'

const S02 = { price: 55000, estimated_days: 3 }
const S04 = { price: 75000, estimated_days: 4 }
const T03 = { price: 60000, estimated_days: 3 }
const S01 = { price: 35000, estimated_days: 1 }

describe('pricing (harus sama dengan create_order di database)', () => {
  it('line total dibulatkan seperti round() Postgres', () => {
    expect(lineTotal(55000, 1, 0.5)).toBe(82500)
    expect(lineTotal(33333, 1, 0.5)).toBe(50000) // 49999.5 → 50000
    expect(lineTotal(60000, 2, 0)).toBe(120000)
  })

  it('hari express = ceil(hari / 2)', () => {
    expect(serviceDays(3, true)).toBe(2)
    expect(serviceDays(1, true)).toBe(1)
    expect(serviceDays(7, false)).toBe(7)
  })

  it('order normal: sama dengan pgTAP (190k, 4 hari)', () => {
    const q = quoteOrder([[S02, S04], [T03]], { isExpress: false, expressRate: 0.5, discount: 0 })
    expect(q).toEqual({ subtotal: 190000, discount: 0, total: 190000, maxDays: 4 })
  })

  it('order express + diskon', () => {
    const q = quoteOrder([[S02], [S01]], { isExpress: true, expressRate: 0.5, discount: 10000 })
    expect(q.subtotal).toBe(82500 + 52500)
    expect(q.total).toBe(125000)
    expect(q.maxDays).toBe(2)
  })

  it('diskon kosong/NaN dianggap 0', () => {
    expect(quoteOrder([[S01]], { isExpress: false, expressRate: 0.5, discount: Number.NaN }).total).toBe(35000)
  })

  it('tanggal estimasi memakai zona Asia/Jakarta', () => {
    // 2026-12-09 18:30 UTC = 2026-12-10 01:30 WIB
    expect(addDaysInZone(3, 'Asia/Jakarta', new Date('2026-12-09T18:30:00Z'))).toBe('2026-12-13')
    expect(addDaysInZone(0, 'Asia/Jakarta', new Date('2026-12-09T10:00:00Z'))).toBe('2026-12-09')
  })

  it('format tanggal Indonesia', () => {
    expect(formatDate('2026-12-12')).toMatch(/12 Des 2026/)
    expect(formatDate(null)).toBe('-')
  })
})
