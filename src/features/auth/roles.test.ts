import { describe, expect, it } from 'vitest'
import { homePathForRole, navForRole, safeRedirect } from './roles'

describe('navForRole', () => {
  it('owner melihat semua menu', () => {
    expect(navForRole('owner').map((r) => r.path)).toEqual(['/kasir', '/order', '/antrean', '/pengeluaran', '/dashboard', '/master', '/pengaturan'])
  })
  it('kasir tidak melihat dashboard', () => {
    expect(navForRole('cashier').map((r) => r.path)).toEqual(['/kasir', '/order', '/antrean', '/pengeluaran', '/master'])
  })
  it('teknisi hanya antrean', () => {
    expect(navForRole('technician').map((r) => r.path)).toEqual(['/antrean'])
  })
})

describe('homePathForRole', () => {
  it.each([
    ['owner', '/kasir'],
    ['cashier', '/kasir'],
    ['technician', '/antrean'],
  ] as const)('%s → %s', (role, path) => expect(homePathForRole(role)).toBe(path))
})

describe('safeRedirect', () => {
  it.each([
    ['/antrean', '/antrean'],
    ['/s/abc?x=1', '/s/abc?x=1'],
    ['//evil.com', null],
    ['/\\evil.com', null],
    ['https://evil.com', null],
    ['/login', null],
    [null, null],
  ])('%s → %s', (input, expected) => expect(safeRedirect(input)).toBe(expected))
})
