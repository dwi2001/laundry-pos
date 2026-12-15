// Ubah CSV hasil export sheet template spreadsheet (Pelanggan, Layanan, Nota + Item) jadi data siap import.
// Nama kolom mengikuti template; validasi di sini untuk pratinjau, backend memvalidasi ulang.
import type { CustomerRow, ImportOrder, ImportOrderItem, ServiceRow } from '../../api/imports'
import type { ItemStatus } from '../../api/orders'
import type { ServiceCategory } from '../../api/services'
import { parseCsv, parseDate, parseMoney, parseYesNo, toRecords, type CsvRecord } from '../../lib/csv'
import { normalizePhone } from '../../lib/phone'

export interface RowError {
  file?: string
  line: number
  message: string
}
export interface Parsed<T> {
  rows: T[]
  errors: RowError[]
  /** Baris yang sengaja tidak diimport, mis. nota yang sudah selesai diambil. */
  skipped: number
}

function requireHeaders(headers: Set<string>, needed: string[], file: string) {
  const missing = needed.filter((h) => !headers.has(h.toLowerCase().replace(/[^a-z0-9]/g, '')))
  if (missing.length) {
    throw new Error(`File ${file} tidak punya kolom: ${missing.join(', ')}. Export ulang sheet ${file} dari template.`)
  }
}

function phoneOf(raw: string): { phone: string } | { error: string } {
  if (/e\+?\d+$/i.test(raw)) return { error: `No. WA "${raw}" terbaca sebagai angka. Format kolom No WA sebagai Teks lalu export ulang.` }
  const phone = normalizePhone(raw)
  return /^62\d{7,13}$/.test(phone) ? { phone } : { error: raw ? `No. WA "${raw}" tidak valid.` : 'No. WA kosong.' }
}

// ---------- Pelanggan ----------

export function parseCustomers(text: string): Parsed<CustomerRow> {
  const { headers, records } = toRecords(parseCsv(text))
  requireHeaders(headers, ['Nama', 'No WA'], 'Pelanggan')
  const rows: CustomerRow[] = []
  const errors: RowError[] = []
  const seen = new Set<string>()
  let skipped = 0
  for (const r of records) {
    const name = r.get('Nama')
    const p = phoneOf(r.get('No WA'))
    if (!name) errors.push({ line: r.line, message: 'Nama kosong.' })
    else if ('error' in p) errors.push({ line: r.line, message: p.error })
    else if (seen.has(p.phone)) skipped++ // duplikat di file yang sama
    else {
      seen.add(p.phone)
      rows.push({ name, phone: p.phone, address: r.get('Alamat'), notes: r.get('Catatan') })
    }
  }
  return { rows, errors, skipped }
}

// ---------- Layanan ----------

const CATEGORY: Record<string, ServiceCategory> = {
  sepatu: 'shoe', shoe: 'shoe', shoes: 'shoe',
  tas: 'bag', bag: 'bag',
  lainnya: 'other', lain: 'other', other: 'other',
}

export function parseServices(text: string): Parsed<ServiceRow> {
  const { headers, records } = toRecords(parseCsv(text))
  requireHeaders(headers, ['Kode', 'Nama Layanan', 'Kategori', 'Harga'], 'Layanan')
  const rows: ServiceRow[] = []
  const errors: RowError[] = []
  for (const r of records) {
    const code = r.get('Kode').toUpperCase()
    const fail = (message: string) => errors.push({ line: r.line, message: `${code || 'Tanpa kode'}: ${message}` })
    const category = CATEGORY[r.get('Kategori').toLowerCase()]
    const price = parseMoney(r.get('Harga'))
    const daysRaw = r.get('Estimasi (hari)', 'Estimasi')
    const days = daysRaw === '' ? 1 : Number(daysRaw)
    const active = parseYesNo(r.get('Aktif'), true)
    if (!/^[A-Z0-9-]{1,10}$/.test(code)) fail('kode harus huruf/angka, maks. 10 karakter.')
    else if (!r.get('Nama Layanan')) fail('nama layanan kosong.')
    else if (!category) fail(`kategori "${r.get('Kategori')}" harus Sepatu, Tas, atau Lainnya.`)
    else if (price === null || Number.isNaN(price)) fail(`harga "${r.get('Harga')}" tidak valid.`)
    else if (!Number.isInteger(days) || days < 0) fail(`estimasi hari "${daysRaw}" tidak valid.`)
    else if (active === null) fail(`kolom Aktif "${r.get('Aktif')}" harus Ya atau Tidak.`)
    else rows.push({ code, name: r.get('Nama Layanan'), category, price, estimated_days: days, is_active: active, description: r.get('Keterangan') })
  }
  return { rows, errors, skipped: 0 }
}

// ---------- Order aktif (sheet Nota + Item) ----------

const STATUS: Record<string, ItemStatus> = {
  antre: 'queued', dikerjakan: 'in_progress', proses: 'in_progress', qc: 'qc', cekkualitas: 'qc',
  selesai: 'done', diambil: 'picked_up', komplain: 'complaint', batal: 'cancelled',
}
const FINISHED: ItemStatus[] = ['picked_up', 'cancelled']

/** "Putih / 42" → warna Putih, ukuran 42; tanpa "/" → semua jadi warna. */
export function splitColorSize(v: string): { color: string; size: string } {
  const i = v.lastIndexOf('/')
  return i < 0 ? { color: v.trim(), size: '' } : { color: v.slice(0, i).trim(), size: v.slice(i + 1).trim() }
}

/** Tanggal dari no. nota PREFIX-YYMMDD-NNN, cadangan bila kolom Tgl Masuk tidak terbaca. */
function dateFromNumber(number: string): string | null {
  const m = /-(\d{2})(\d{2})(\d{2})-/.exec(number)
  return m ? parseDate(`20${m[1]}-${m[2]}-${m[3]}`) : null
}

export function parseOrders(notaText: string, itemText: string): Parsed<ImportOrder> {
  const nota = toRecords(parseCsv(notaText))
  const item = toRecords(parseCsv(itemText))
  requireHeaders(nota.headers, ['No Nota', 'Tgl Masuk', 'No WA'], 'Nota')
  requireHeaders(item.headers, ['No Nota', 'Jenis Barang', 'Kode Layanan', 'Status'], 'Item')
  const errors: RowError[] = []

  // Kelompokkan baris Item: per nota → per tag (1 baris = 1 layanan; barang sama = tag sama).
  const itemsByOrder = new Map<string, Map<string, { rec: CsvRecord; item: ImportOrderItem }>>()
  for (const r of item.records) {
    const number = r.get('No Nota').toUpperCase()
    if (!number) continue
    const fail = (message: string) => errors.push({ file: 'Item', line: r.line, message: `${number}: ${message}` })
    const statusRaw = r.get('Status')
    const status = statusRaw === '' ? 'queued' : STATUS[statusRaw.toLowerCase().replace(/[^a-z]/g, '')]
    const code = r.get('Kode Layanan').toUpperCase()
    const price = parseMoney(r.get('Harga'))
    const express = parseYesNo(r.get('Express?', 'Express'), false)
    if (!status) { fail(`status "${statusRaw}" tidak dikenal.`); continue }
    if (!code) { fail('kode layanan kosong.'); continue }
    if (Number.isNaN(price)) { fail(`harga "${r.get('Harga')}" tidak valid.`); continue }
    if (express === null) { fail(`kolom Express "${r.get('Express?', 'Express')}" harus Ya atau Tidak.`); continue }

    const tags = itemsByOrder.get(number) ?? new Map()
    itemsByOrder.set(number, tags)
    const tag = r.get('Tag Item').toUpperCase() || `${number}#${r.line}`
    const existing = tags.get(tag)
    const service = { code, price, express }
    if (existing) {
      existing.item.services.push(service)
      continue
    }
    if (!r.get('Jenis Barang')) { fail('jenis barang kosong.'); continue }
    tags.set(tag, {
      rec: r,
      item: {
        tag_code: tag.includes('#') ? '' : tag,
        item_type: r.get('Jenis Barang'),
        brand: r.get('Merek'),
        ...splitColorSize(r.get('Warna / Ukuran', 'Warna')),
        initial_condition: r.get('Kondisi Awal'),
        status,
        estimated_done_on: parseDate(r.get('Estimasi Selesai')),
        done_on: parseDate(r.get('Tgl Selesai')),
        picked_up_on: parseDate(r.get('Tgl Diambil')),
        services: [service],
      },
    })
  }

  const rows: ImportOrder[] = []
  let skipped = 0
  const seen = new Set<string>()
  for (const r of nota.records) {
    const number = r.get('No Nota').toUpperCase()
    if (!number || seen.has(number)) continue
    seen.add(number)
    const fail = (message: string) => errors.push({ file: 'Nota', line: r.line, message: `${number}: ${message}` })
    const items = [...(itemsByOrder.get(number)?.values() ?? [])].map((x) => x.item)
    itemsByOrder.delete(number)
    if (items.length === 0) { fail('tidak ada barang di sheet Item.'); continue }
    // Hanya order aktif: minimal 1 barang belum Diambil/Batal.
    if (items.every((it) => FINISHED.includes(it.status))) { skipped++; continue }

    const p = phoneOf(r.get('No WA'))
    const receivedOn = parseDate(r.get('Tgl Masuk')) ?? dateFromNumber(number)
    const discount = parseMoney(r.get('Diskon'))
    const paid = parseMoney(r.get('Dibayar'))
    if ('error' in p) { fail(p.error); continue }
    if (!receivedOn) { fail(`Tgl Masuk "${r.get('Tgl Masuk')}" tidak terbaca (pakai format hari/bulan/tahun).`); continue }
    if (Number.isNaN(discount)) { fail(`diskon "${r.get('Diskon')}" tidak valid.`); continue }
    if (Number.isNaN(paid)) { fail(`dibayar "${r.get('Dibayar')}" tidak valid.`); continue }
    rows.push({
      order_number: number,
      received_on: receivedOn,
      customer: { name: r.get('Nama Pelanggan') || r.get('Nama'), phone: p.phone },
      discount: discount ?? 0,
      paid: paid ?? 0,
      notes: r.get('Catatan'),
      items,
    })
  }
  for (const [number, tags] of itemsByOrder) {
    const first = [...tags.values()][0]
    errors.push({ file: 'Item', line: first.rec.line, message: `${number}: no. nota tidak ada di sheet Nota.` })
  }
  return { rows, errors: errors.sort((a, b) => (a.file ?? '').localeCompare(b.file ?? '') || a.line - b.line), skipped }
}
