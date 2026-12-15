// Pesan WhatsApp ke pelanggan dari template (Pengaturan Toko); default di sini bila owner belum mengubah.
import type { OrderDetail } from '../../api/orders'
import type { StoreSettings, TemplateKey } from '../../api/store'
import { formatDate, formatDateTime, formatPhone, formatRupiah } from '../../lib/format'
import { renderTemplate } from '../../lib/template'

export const TEMPLATE_LABEL: Record<TemplateKey, string> = {
  receipt: 'Nota order',
  ready: 'Siap diambil',
  reminder: 'Pengingat belum diambil',
}

export const DEFAULT_TEMPLATES: Record<TemplateKey, string> = {
  receipt: `*{toko}*
{alamat}

*Nota {no_nota}*
Tanggal: {tanggal}
Pelanggan: {pelanggan}

{daftar_barang}

Subtotal: {subtotal}
Diskon: -{diskon}
*Total: {total}*
Dibayar: {dibayar}
*{status_bayar}*

Estimasi selesai: {estimasi}
Catatan: {catatan}

Cek status pesanan:
{link_status}

{info_pembayaran}
{catatan_kaki}

Terima kasih 🙏`,
  ready: `Halo {pelanggan} 👋

Pesanan *{no_nota}* di *{toko}* sudah selesai dan siap diambil:
{barang_siap}

*{status_bayar}*
{info_pembayaran}

Alamat: {alamat}
Cek status: {link_status}

Terima kasih 🙏`,
  reminder: `Halo {pelanggan}, kami mengingatkan pesanan *{no_nota}* di *{toko}* sudah selesai sejak {tgl_selesai} ({lama_menunggu}) dan belum diambil:
{barang_siap}

*{status_bayar}*
{info_pembayaran}

Mohon segera diambil ya 🙏
Alamat: {alamat}
Cek status: {link_status}`,
}

/** Placeholder yang bisa dipakai di template (ditampilkan sebagai tombol sisip di Pengaturan). */
export const PLACEHOLDERS: { key: string; label: string }[] = [
  { key: 'pelanggan', label: 'Nama pelanggan' },
  { key: 'no_nota', label: 'No. nota' },
  { key: 'toko', label: 'Nama toko' },
  { key: 'alamat', label: 'Alamat toko' },
  { key: 'wa_toko', label: 'No. WA toko' },
  { key: 'tanggal', label: 'Tanggal masuk' },
  { key: 'daftar_barang', label: 'Rincian barang & harga' },
  { key: 'barang_siap', label: 'Barang yang sudah selesai' },
  { key: 'jumlah_barang', label: 'Jumlah barang' },
  { key: 'subtotal', label: 'Subtotal' },
  { key: 'diskon', label: 'Diskon (kosong jika 0)' },
  { key: 'total', label: 'Total' },
  { key: 'dibayar', label: 'Sudah dibayar' },
  { key: 'sisa', label: 'Sisa tagihan (kosong jika lunas)' },
  { key: 'status_bayar', label: '"Status: LUNAS" / "Sisa tagihan: Rp…"' },
  { key: 'estimasi', label: 'Estimasi selesai' },
  { key: 'tgl_selesai', label: 'Tanggal selesai' },
  { key: 'lama_menunggu', label: 'Lama belum diambil (hari)' },
  { key: 'catatan', label: 'Catatan order' },
  { key: 'link_status', label: 'Link cek status' },
  { key: 'info_pembayaran', label: 'Info pembayaran (kosong jika lunas)' },
  { key: 'catatan_kaki', label: 'Catatan kaki nota' },
]

export function statusUrl(origin: string, token: string): string {
  return `${origin}/s/${token}`
}

type Store = Pick<StoreSettings, 'name' | 'phone' | 'address' | 'timezone' | 'paymentInfo' | 'receiptFooter'>

const describe = (i: OrderDetail['items'][number]) => [i.item_type, i.brand, i.color, i.size].filter(Boolean).join(' ')
const letter = (tag: string) => tag.split('-').pop()
const DAY = 86_400_000

/** Nilai semua placeholder untuk satu nota. */
export function messageVars({ summary: o, items, notes }: OrderDetail, store: Store, origin: string, now = new Date()): Record<string, string> {
  const done = items.filter((i) => i.status === 'done')
  const lastDone = done.map((i) => i.done_at).filter((d): d is string => !!d).sort().pop() ?? null
  const firstDone = done.map((i) => i.done_at).filter((d): d is string => !!d).sort()[0] ?? null
  const waitingDays = firstDone ? Math.floor((now.getTime() - new Date(firstDone).getTime()) / DAY) : 0
  const balance = o.balance ?? 0
  return {
    toko: store.name,
    alamat: store.address ?? '',
    wa_toko: store.phone ? formatPhone(store.phone) : '',
    pelanggan: o.customer_name ?? '',
    no_nota: o.order_number ?? '',
    tanggal: formatDateTime(o.received_at, store.timezone),
    daftar_barang: items
      .map((i) =>
        [
          `${letter(i.tag_code)}. ${describe(i)}${i.status === 'cancelled' ? ' (batal)' : ''}`,
          ...i.order_item_services.map((s) => `   - ${s.service_name}: ${formatRupiah(s.line_total)}`),
        ].join('\n'),
      )
      .join('\n'),
    barang_siap: done.map((i) => `${letter(i.tag_code)}. ${describe(i)}`).join('\n'),
    jumlah_barang: String(items.filter((i) => i.status !== 'cancelled').length),
    subtotal: formatRupiah(o.subtotal),
    diskon: o.discount ? formatRupiah(o.discount) : '',
    total: formatRupiah(o.total),
    dibayar: formatRupiah(o.paid),
    sisa: balance > 0 ? formatRupiah(balance) : '',
    status_bayar: balance <= 0 ? 'Status: LUNAS' : `Sisa tagihan: ${formatRupiah(balance)}`,
    estimasi: `${formatDate(o.estimated_done_on)}${o.is_express ? ' (Express)' : ''}`,
    tgl_selesai: lastDone ? formatDate(lastDone) : '',
    lama_menunggu: waitingDays > 0 ? `${waitingDays} hari` : '',
    catatan: notes ?? '',
    link_status: o.public_token ? statusUrl(origin, o.public_token) : '',
    info_pembayaran: balance > 0 && store.paymentInfo ? `Pembayaran: ${store.paymentInfo}` : '',
    catatan_kaki: store.receiptFooter ?? '',
  }
}

export function templateFor(key: TemplateKey, store: Pick<StoreSettings, 'waTemplates'>): string {
  return store.waTemplates[key]?.trim() || DEFAULT_TEMPLATES[key]
}

export function buildMessage(
  key: TemplateKey,
  detail: OrderDetail,
  store: Store & Pick<StoreSettings, 'waTemplates'>,
  origin: string,
  now = new Date(),
): string {
  return renderTemplate(templateFor(key, store), messageVars(detail, store, origin, now))
}

/** Barang selesai yang sudah melewati batas hari belum diambil → tampilkan tombol pengingat. */
export function isOverdueForPickup(detail: OrderDetail, reminderDays: number, now = new Date()): boolean {
  return detail.items.some((i) => i.status === 'done' && i.done_at && now.getTime() - new Date(i.done_at).getTime() > reminderDays * DAY)
}
