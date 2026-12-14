import { describe, expect, it } from 'vitest'
import { formatMonth, groupByDate, monthRange, shiftMonth } from './month'

describe('monthRange', () => {
  it.each([
    ['2026-12', '2026-12-01', '2026-12-31'],
    ['2026-11', '2026-11-01', '2026-11-30'],
    ['2028-02', '2028-02-01', '2028-02-29'],
    ['2027-02', '2027-02-01', '2027-02-28'],
  ])('%s', (month, from, to) => expect(monthRange(month)).toEqual({ from, to }))
})

describe('shiftMonth', () => {
  it('mundur melewati tahun', () => expect(shiftMonth('2026-01', -1)).toBe('2025-12'))
  it('maju melewati tahun', () => expect(shiftMonth('2026-12', 1)).toBe('2027-01'))
})

it('formatMonth', () => expect(formatMonth('2026-12')).toBe('Desember 2026'))

it('groupByDate menjumlah per tanggal', () => {
  const rows = [
    { spent_on: '2026-12-14', amount: 10000 },
    { spent_on: '2026-12-14', amount: 5000 },
    { spent_on: '2026-12-10', amount: 2000 },
  ]
  expect(groupByDate(rows).map((g) => [g.date, g.total, g.rows.length])).toEqual([
    ['2026-12-14', 15000, 2],
    ['2026-12-10', 2000, 1],
  ])
})
