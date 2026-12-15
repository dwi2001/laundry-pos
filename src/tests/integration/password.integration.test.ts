// Integration test ke Supabase LOKAL. Jalankan: pnpm test:integration (butuh pnpm db:start + seed).
// Email reset ditangkap Mailpit lokal (http://127.0.0.1:54324).
import { afterAll, describe, expect, it } from 'vitest'
import { changePassword, requestPasswordReset, signInWithPassword, signOut } from '../../api/auth'

const run = import.meta.env.RUN_INTEGRATION === '1'
const EMAIL = 'teknisi@laundry.local'
const SEED_PASSWORD = 'password123'

describe.skipIf(!run)('password (Supabase lokal)', () => {
  afterAll(() => signOut())

  it('ganti password sendiri: cek password lama, lalu bisa login dengan yang baru', async () => {
    await signInWithPassword(EMAIL, SEED_PASSWORD)
    await expect(changePassword(EMAIL, 'salah-sekali', 'rahasiaBaru1')).rejects.toThrow('Password lama salah.')

    await changePassword(EMAIL, SEED_PASSWORD, 'rahasiaBaru1')
    await signOut()
    await expect(signInWithPassword(EMAIL, SEED_PASSWORD)).rejects.toThrow('Email atau password salah.')
    await signInWithPassword(EMAIL, 'rahasiaBaru1')

    // Kembalikan password seed agar test lain tetap jalan.
    await changePassword(EMAIL, 'rahasiaBaru1', SEED_PASSWORD)
    await signOut()
    await signInWithPassword(EMAIL, SEED_PASSWORD)
  })

  it('lupa password mengirim email berisi link reset', async () => {
    await signOut()
    const since = new Date()
    await requestPasswordReset('kasir@laundry.local', 'http://localhost:5173/reset-password')
    // Email terdaftar maupun tidak, fungsi tidak membocorkan (tidak error).
    await expect(requestPasswordReset('tidak-ada@laundry.local', 'http://localhost:5173/reset-password')).resolves.toBeUndefined()

    let found = false
    for (let i = 0; i < 20 && !found; i++) {
      const res = await fetch('http://127.0.0.1:54324/api/v1/search?query=to:kasir@laundry.local')
      const { messages } = (await res.json()) as { messages: { Created: string }[] }
      found = messages.some((m) => new Date(m.Created) >= new Date(since.getTime() - 2000))
      if (!found) await new Promise((r) => setTimeout(r, 250))
    }
    expect(found).toBe(true)
  })
})
