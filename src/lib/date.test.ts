import { describe, expect, it } from 'vitest'
import { todayIn } from './date'

describe('todayIn', () => {
  it('memakai zona toko, bukan UTC', () => {
    // 18.00 UTC = 01.00 WIB hari berikutnya
    expect(todayIn('Asia/Jakarta', new Date('2026-12-14T18:00:00Z'))).toBe('2026-12-15')
    expect(todayIn('UTC', new Date('2026-12-14T18:00:00Z'))).toBe('2026-12-14')
  })
})
