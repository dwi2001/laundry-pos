import { describe, expect, it } from 'vitest'
import { parseCustomers, parseOrders, parseServices, splitColorSize } from './importers'

// Bentuk CSV hasil "Save as CSV" sheet template (Excel Indonesia memakai titik koma).
const PELANGGAN = `ID Pelanggan;Nama;No WA;Alamat;Catatan;Tgl Daftar;Jumlah Nota;Total Belanja
P0001;Budi Santoso;081234567890;Jl. Melati No. 5;;08/12/2026;1;55000
P0002;Sinta;6.28571E+12;;;;;
P0003;;0812;;;;;
P0004;Budi lagi;0812-3456-7890;;;;;
;;;;;;;
`

describe('parseCustomers', () => {
  it('normalisasi no. WA, error per baris, duplikat di file dilewati', () => {
    const r = parseCustomers(PELANGGAN)
    expect(r.rows).toEqual([{ name: 'Budi Santoso', phone: '6281234567890', address: 'Jl. Melati No. 5', notes: '' }])
    expect(r.errors.map((e) => e.line)).toEqual([3, 4])
    expect(r.errors[0].message).toMatch(/terbaca sebagai angka/)
    expect(r.skipped).toBe(1)
  })
  it('kolom wajib hilang → error jelas', () => {
    expect(() => parseCustomers('Nama,Telepon\nA,1')).toThrow('File Pelanggan tidak punya kolom: No WA.')
  })
})

describe('parseServices', () => {
  it('kategori & Aktif bahasa Indonesia, harga berformat', () => {
    const r = parseServices(`Kode,Nama Layanan,Kategori,Harga,Estimasi (hari),Aktif,Keterangan
s01,Fast Clean,Sepatu,"Rp 35.000",1,Ya,Luar
T03,Deep Clean Tas,Tas,75000,4,Tidak,
X1,Aneh,Mobil,1000,1,Ya,`)
    expect(r.rows).toEqual([
      { code: 'S01', name: 'Fast Clean', category: 'shoe', price: 35000, estimated_days: 1, is_active: true, description: 'Luar' },
      { code: 'T03', name: 'Deep Clean Tas', category: 'bag', price: 75000, estimated_days: 4, is_active: false, description: '' },
    ])
    expect(r.errors).toEqual([{ line: 4, message: 'X1: kategori "Mobil" harus Sepatu, Tas, atau Lainnya.' }])
  })
})

const NOTA = `No Nota,Tgl Masuk,ID Pelanggan,Nama Pelanggan,No WA,Jml Baris Layanan,Subtotal,Diskon,Total,Dibayar,Sisa Tagihan,Status Bayar,Status Order,Catatan
LS-261208-001,08/12/2026,P0001,Budi Santoso,081234567890,3,195000,0,195000,50000,145000,DP,Proses,
LS-261207-002,07/12/2026,P0002,Sinta,6285711112222,1,35000,0,35000,35000,0,Lunas,Diambil,
LS-261206-003,,P0001,Budi Santoso,081234567890,1,35000,5000,30000,0,30000,Belum Bayar,Proses,titip
`
const ITEM = `No Nota,Tag Item,Nama Pelanggan,Jenis Barang,Merek,Warna / Ukuran,Kondisi Awal,Kode Layanan,Nama Layanan,Harga,Express?,Subtotal,Tgl Masuk,Estimasi Selesai,Status,Teknisi,Tgl Selesai,Tgl Diambil
LS-261208-001,LS-261208-001-A,Budi,Sneakers,Nike,Putih / 42,Sol kuning,S02,Deep Clean,55000,Tidak,55000,08/12/2026,11/12/2026,Dikerjakan,Andi,,
LS-261208-001,LS-261208-001-A,Budi,Sneakers,Nike,Putih / 42,(barang sama),S04,Unyellowing,75000,Tidak,75000,08/12/2026,12/12/2026,Dikerjakan,Andi,,
LS-261208-001,LS-261208-001-B,Budi,Tas Ransel,Eiger,Hitam,Resleting,T03,Deep Clean Tas,65000,Ya,97500,08/12/2026,10/12/2026,Selesai,,10/12/2026,
LS-261207-002,LS-261207-002-A,Sinta,Sneakers,,,,S01,Fast,35000,Tidak,35000,07/12/2026,08/12/2026,Diambil,,08/12/2026,09/12/2026
LS-261206-003,LS-261206-003-A,Budi,Sneakers,,,,S01,Fast,35000,Tidak,35000,,,Antre,,,
LS-999999-999,LS-999999-999-A,X,Sneakers,,,,S01,Fast,35000,Tidak,35000,,,Antre,,,
`

describe('parseOrders', () => {
  const r = parseOrders(NOTA, ITEM)

  it('hanya order aktif; yang sudah diambil semua dilewati', () => {
    expect(r.rows.map((o) => o.order_number)).toEqual(['LS-261208-001', 'LS-261206-003'])
    expect(r.skipped).toBe(1)
  })

  it('baris layanan dengan tag sama digabung jadi 1 barang', () => {
    const [order] = r.rows
    expect(order).toMatchObject({ received_on: '2026-12-08', paid: 50000, discount: 0, customer: { phone: '6281234567890' } })
    expect(order.items).toHaveLength(2)
    expect(order.items[0]).toMatchObject({
      tag_code: 'LS-261208-001-A', color: 'Putih', size: '42', status: 'in_progress', estimated_done_on: '2026-12-11',
      services: [{ code: 'S02', price: 55000, express: false }, { code: 'S04', price: 75000, express: false }],
    })
    expect(order.items[1]).toMatchObject({ status: 'done', done_on: '2026-12-10', services: [{ code: 'T03', express: true }] })
  })

  it('Tgl Masuk kosong → diambil dari no. nota', () => {
    expect(r.rows[1]).toMatchObject({ received_on: '2026-12-06', discount: 5000, notes: 'titip' })
  })

  it('barang tanpa nota dilaporkan', () => {
    expect(r.errors).toEqual([{ file: 'Item', line: 7, message: 'LS-999999-999: no. nota tidak ada di sheet Nota.' }])
  })
})

it('splitColorSize', () => {
  expect(splitColorSize('Putih / 42')).toEqual({ color: 'Putih', size: '42' })
  expect(splitColorSize('Hitam')).toEqual({ color: 'Hitam', size: '' })
})
