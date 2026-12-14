import { describe, expect, it } from 'vitest'
import { periodRange } from './period'

describe('periodRange', () => {
  it('hari ini', () => {
    expect(periodRange('today', '2026-12-14')).toEqual({ from: '2026-12-14', to: '2026-12-14' })
  })
  it('7 hari termasuk hari ini, melewati batas bulan', () => {
    expect(periodRange('7d', '2026-12-03')).toEqual({ from: '2026-11-27', to: '2026-12-03' })
  })
  it('bulan ini sampai hari ini', () => {
    expect(periodRange('month', '2026-12-14')).toEqual({ from: '2026-12-01', to: '2026-12-14' })
  })
  it('bulan lalu penuh, melewati tahun', () => {
    expect(periodRange('last_month', '2027-01-10')).toEqual({ from: '2026-12-01', to: '2026-12-31' })
  })
  it('bulan lalu Februari kabisat', () => {
    expect(periodRange('last_month', '2028-03-31')).toEqual({ from: '2028-02-01', to: '2028-02-29' })
  })
})
