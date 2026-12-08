import { describe, expect, it } from 'vitest'
import { translateAuthError } from './auth'

describe('translateAuthError', () => {
  it('menerjemahkan error umum', () => {
    expect(translateAuthError('Invalid login credentials')).toBe('Email atau password salah.')
    expect(translateAuthError('TypeError: Failed to fetch')).toBe('Tidak bisa terhubung ke server. Cek koneksi internet.')
  })
  it('error lain dibiarkan apa adanya', () => {
    expect(translateAuthError('Something else')).toBe('Something else')
  })
})
