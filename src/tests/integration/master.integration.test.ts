// Integration test ke Supabase LOKAL. Jalankan: pnpm test:integration (butuh pnpm db:start + seed).
import { afterAll, describe, expect, it } from 'vitest'
import { getSupabase } from '../../lib/supabase'
import { signInWithPassword, signOut } from '../../api/auth'
import { saveCustomer, searchCustomers } from '../../api/customers'
import { listServices, saveService } from '../../api/services'

const run = import.meta.env.RUN_INTEGRATION === '1'
const uniq = Date.now().toString().slice(-7)

describe.skipIf(!run)('master data (Supabase lokal)', () => {
  afterAll(() => signOut())

  it('kasir: lihat layanan aktif, tidak bisa tambah layanan', async () => {
    await signInWithPassword('kasir@laundry.local', 'password123')
    const services = await listServices()
    expect(services.length).toBeGreaterThanOrEqual(12)
    await expect(
      saveService({ code: `Z${uniq.slice(-4)}`, name: 'Ilegal', category: 'shoe', price: 1, estimated_days: 1, description: null, is_active: true }),
    ).rejects.toThrow('Anda tidak punya akses untuk aksi ini.')
  })

  it('kasir: tambah pelanggan (no. HP dinormalisasi), duplikat ditolak, cari nama & HP', async () => {
    const phone = `0813${uniq}`
    const created = await saveCustomer({ name: `  Andi Wijaya ${uniq} `, phone, address: ' ', notes: '' })
    expect(created.message).toBe('Pelanggan berhasil ditambahkan.')
    const c = created.data
    expect(c.phone).toBe(`62813${uniq}`)
    expect(c.name).toBe(`Andi Wijaya ${uniq}`)
    expect(c.address).toBeNull()

    await expect(saveCustomer({ name: 'Dobel', phone: `+62 813 ${uniq}`, address: null, notes: null })).rejects.toThrow(
      `No. WhatsApp 0813${uniq} sudah terdaftar untuk pelanggan lain.`,
    )

    expect((await searchCustomers(`andi wijaya ${uniq}`)).map((x) => x.id)).toEqual([c.id])
    expect((await searchCustomers(`0813${uniq}`)).map((x) => x.id)).toEqual([c.id])
    expect((await searchCustomers(uniq.slice(-4))).map((x) => x.id)).toContain(c.id)
    expect((await searchCustomers('budi santoso')).map((x) => x.name)).toContain('Budi Santoso')

    const updated = await saveCustomer({ name: 'Andi W.', phone, address: 'Jl. Baru', notes: null }, c.id)
    expect(updated).toMatchObject({ message: 'Pelanggan berhasil diperbarui.', data: { name: 'Andi W.' } })
  })

  it('owner: tambah & ubah layanan, nonaktif tidak muncul di daftar aktif', async () => {
    await signOut()
    await signInWithPassword('owner@laundry.local', 'password123')
    const code = `Q${uniq.slice(-4)}`
    const created = await saveService({ code, name: 'Tes Layanan', category: 'bag', price: 45000, estimated_days: 2, description: null, is_active: true })
    expect(created.message).toBe('Layanan berhasil ditambahkan.')
    const s = created.data
    await expect(
      saveService({ code, name: 'Dobel', category: 'bag', price: 1, estimated_days: 1, description: null, is_active: true }),
    ).rejects.toThrow(`Kode layanan ${code} sudah dipakai.`)

    await saveService( { code, name: 'Tes Layanan', category: 'bag', price: 47000, estimated_days: 2, description: null, is_active: false }, s.id)
    expect((await listServices()).some((x) => x.id === s.id)).toBe(false)
    expect((await listServices({ includeInactive: true })).find((x) => x.id === s.id)?.price).toBe(47000)

    expect((await getSupabase().auth.getUser()).data.user?.email).toBe('owner@laundry.local')
  })
})
