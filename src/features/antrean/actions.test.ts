import { describe, expect, it } from 'vitest'
import { actionsFor, dueState } from './actions'

describe('actionsFor', () => {
  it('teknisi tidak ditawari Diambil / Batal', () => {
    expect(actionsFor('done', 'technician').map((a) => a.to)).toEqual(['qc', 'complaint'])
    expect(actionsFor('queued', 'technician').map((a) => a.to)).toEqual(['in_progress'])
  })
  it('kasir ditawari Diambil sebagai aksi utama di Selesai', () => {
    expect(actionsFor('done', 'cashier')[0]).toMatchObject({ to: 'picked_up', tone: 'primary' })
  })
  it('komplain & batal minta alasan', () => {
    expect(actionsFor('done', 'owner').find((a) => a.to === 'complaint')?.needsNote).toBe(true)
    expect(actionsFor('queued', 'owner').find((a) => a.to === 'cancelled')?.needsNote).toBe(true)
  })
  it('status di luar board → tanpa aksi', () => {
    expect(actionsFor('picked_up', 'owner')).toEqual([])
  })
})

describe('dueState', () => {
  it('terlambat / hari ini / aman', () => {
    expect(dueState('2026-12-08', 'in_progress', '2026-12-09')).toBe('late')
    expect(dueState('2026-12-09', 'queued', '2026-12-09')).toBe('today')
    expect(dueState('2026-12-10', 'queued', '2026-12-09')).toBeNull()
  })
  it('barang selesai tidak dianggap terlambat', () => {
    expect(dueState('2026-12-01', 'done', '2026-12-09')).toBeNull()
  })
})
