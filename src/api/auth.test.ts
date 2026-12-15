import { describe, expect, it } from 'vitest'
import { translateAuthError } from './auth'

describe('translateAuthError', () => {
  it('menerjemahkan error umum', () => {
    expect(translateAuthError('Invalid login credentials')).toBe('Email atau password salah.')
    expect(translateAuthError('TypeError: Failed to fetch')).toBe('Tidak bisa terhubung ke server. Cek koneksi internet.')
  })
  it('menerjemahkan error ganti / reset password', () => {
    expect(translateAuthError('New password should be different from the old password.')).toBe(
      'Password baru harus berbeda dari password lama.',
    )
    expect(translateAuthError('Auth session missing!')).toBe('Link sudah kedaluwarsa atau sudah dipakai. Minta link baru.')
  })
  it('error lain dibiarkan apa adanya', () => {
    expect(translateAuthError('Something else')).toBe('Something else')
  })
})
