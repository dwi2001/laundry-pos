import { describe, expect, it } from 'vitest'
import { changePasswordSchema, newPasswordSchema } from './passwordSchema'

const issues = (r: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  r.success ? [] : r.error!.issues.map((i) => `${i.path.join('.')}: ${i.message}`)

describe('newPasswordSchema', () => {
  it('lolos jika ≥ 8 karakter dan konfirmasi sama', () => {
    expect(newPasswordSchema.safeParse({ password: 'rahasia123', confirm: 'rahasia123' }).success).toBe(true)
  })
  it('terlalu pendek', () => {
    expect(issues(newPasswordSchema.safeParse({ password: 'pendek', confirm: 'pendek' }))).toEqual(['password: Minimal 8 karakter'])
  })
  it('konfirmasi beda', () => {
    expect(issues(newPasswordSchema.safeParse({ password: 'rahasia123', confirm: 'rahasia124' }))).toEqual([
      'confirm: Konfirmasi password tidak sama',
    ])
  })
})

describe('changePasswordSchema', () => {
  it('password baru tidak boleh sama dengan yang lama', () => {
    expect(issues(changePasswordSchema.safeParse({ current: 'rahasia123', password: 'rahasia123', confirm: 'rahasia123' }))).toEqual([
      'password: Password baru harus berbeda dari password lama',
    ])
  })
  it('password lama wajib', () => {
    expect(issues(changePasswordSchema.safeParse({ current: '', password: 'rahasia123', confirm: 'rahasia123' }))).toContain(
      'current: Password lama wajib diisi',
    )
  })
})
