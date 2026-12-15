// Integration test ke Supabase LOKAL. Jalankan: pnpm test:integration
import { afterAll, describe, expect, it } from 'vitest'
import { signInWithPassword, signOut } from '../../api/auth'
import { importCustomers, importOrders, importServices } from '../../api/imports'
import { listQueue } from '../../api/queue'
import { parseCustomers, parseOrders, parseServices } from '../../features/import/importers'

const run = import.meta.env.RUN_INTEGRATION === '1'

describe.skipIf(!run)('import CSV dari spreadsheet (Supabase lokal)', () => {
  afterAll(() => signOut())

  it('owner import layanan, pelanggan, lalu order aktif; impor ulang aman', async () => {
    await signInWithPassword('owner@laundry.local', 'password123')
    // Nomor unik per run: tanggal lama + urutan acak agar tidak bentrok dengan run sebelumnya.
    const seq = String(100 + Math.floor(Math.random() * 899))
    const number = `LS-260101-${seq}`
    const phone = `0819${Date.now().toString().slice(-8)}`

    const services = parseServices('Kode;Nama Layanan;Kategori;Harga;Estimasi (hari);Aktif\nIMP1;Layanan Impor;Sepatu;Rp 20.000;2;Ya\n')
    expect((await importServices(services.rows)).message).toMatch(/layanan/)

    const customers = parseCustomers(`Nama;No WA\nPelanggan Impor;${phone}\n`)
    expect((await importCustomers(customers.rows)).message).toBe('1 pelanggan diimport.')

    const orders = parseOrders(
      `No Nota;Tgl Masuk;Nama Pelanggan;No WA;Diskon;Dibayar\n${number};01/01/2026;Pelanggan Impor;${phone};0;10000\n`,
      `No Nota;Tag Item;Jenis Barang;Merek;Warna / Ukuran;Kode Layanan;Harga;Express?;Status\n` +
        `${number};${number}-A;Sneakers;Adidas;Hitam / 41;IMP1;20000;Tidak;Dikerjakan\n`,
    )
    expect(orders.errors).toEqual([])
    expect((await importOrders(orders.rows)).message).toBe('1 nota (1 barang) diimport.')
    expect((await importOrders(orders.rows)).message).toBe('0 nota (0 barang) diimport, 1 nota dilewati karena sudah ada.')

    const queued = (await listQueue()).find((i) => i.tag_code === `${number}-A`)
    expect(queued).toMatchObject({ status: 'in_progress', brand: 'Adidas', color: 'Hitam', size: '41' })
  }, 30_000)
})
