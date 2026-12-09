import { describe, expect, it } from 'vitest'
import { toAppError } from './errors'

describe('toAppError', () => {
  it('pesan dari backend diteruskan apa adanya', () => {
    expect(toAppError({ code: '23505', message: 'No. WhatsApp 0812 sudah terdaftar.' }).message).toBe(
      'No. WhatsApp 0812 sudah terdaftar.',
    )
  })
  it('offline', () => {
    expect(toAppError({ message: 'TypeError: Failed to fetch' }).message).toMatch(/koneksi internet/)
  })
  it('sesi habis', () => {
    expect(toAppError({ code: 'PGRST303', message: 'JWT expired' }).message).toBe('Sesi habis. Silakan login ulang.')
  })
})
