// Integration test ke Supabase LOKAL. Jalankan: pnpm test:integration
// Butuh pnpm db:start + seed, dan Edge Function: pnpm exec supabase functions serve
import { afterAll, describe, expect, it } from 'vitest'
import { signInWithPassword, signOut } from '../../api/auth'
import { createStaff, generatePassword, listStaff, resetStaffPassword, updateStaff } from '../../api/staff'

const run = import.meta.env.RUN_INTEGRATION === '1'

describe.skipIf(!run)('manajemen user (Supabase lokal + Edge Function)', () => {
  afterAll(() => signOut())

  it('owner membuat akun, reset password, nonaktifkan; kasir ditolak', async () => {
    await signInWithPassword('owner@laundry.local', 'password123')
    const email = `kasir-${Date.now()}@laundry.local`
    const password = generatePassword()

    const created = await createStaff({ full_name: 'Kasir Baru', email, role: 'cashier', password })
    expect(created.message).toBe(`Akun Kasir Baru berhasil dibuat. Login dengan ${email} dan password yang tadi diisi.`)
    await expect(createStaff({ full_name: 'Dobel', email, role: 'cashier', password })).rejects.toThrow(`Email ${email} sudah terdaftar.`)
    await expect(createStaff({ full_name: 'X', email: 'x@y.z', role: 'cashier', password: 'pendek' })).rejects.toThrow(
      'Password minimal 8 karakter.',
    )
    expect((await listStaff()).find((s) => s.email === email)).toMatchObject({ full_name: 'Kasir Baru', role: 'cashier', is_active: true })

    const newPassword = generatePassword()
    expect((await resetStaffPassword(created.data.id, newPassword)).message).toBe(
      'Password Kasir Baru berhasil diganti. Berikan password baru ke yang bersangkutan.',
    )

    // Akun baru bisa login dengan password baru, tapi tidak boleh membuat akun.
    await signOut()
    await signInWithPassword(email, newPassword)
    await expect(createStaff({ full_name: 'Y', email: `y-${Date.now()}@laundry.local`, role: 'owner', password })).rejects.toThrow(
      'Anda tidak punya akses untuk aksi ini.',
    )

    await signOut()
    await signInWithPassword('owner@laundry.local', 'password123')
    expect((await updateStaff(created.data.id, { full_name: 'Kasir Baru', role: 'cashier', is_active: false })).message).toBe(
      'Akun Kasir Baru dinonaktifkan. Akun ini tidak bisa lagi mengakses data toko.',
    )
  }, 30_000) // cold start Edge Function lokal bisa beberapa detik
})
