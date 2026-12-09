import { describe, expect, it } from 'vitest'
import { toAppError } from './errors'

describe('toAppError', () => {
  it('duplikat pakai pesan konteks', () => {
    expect(toAppError({ code: '23505', message: 'dup' }, { duplicate: 'No. HP sudah terdaftar.' }).message).toBe(
      'No. HP sudah terdaftar.',
    )
  })
  it('akses ditolak', () => {
    expect(toAppError({ code: '42501', message: 'new row violates row-level security' }).message).toBe(
      'Anda tidak punya akses untuk aksi ini.',
    )
  })
  it('offline', () => {
    expect(toAppError({ message: 'TypeError: Failed to fetch' }).message).toMatch(/koneksi internet/)
  })
})
