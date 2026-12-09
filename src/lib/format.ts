const rupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })

/** 55000 → "Rp 55.000" (spasi biasa, bukan NBSP). */
export function formatRupiah(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return '-'
  return rupiah.format(value).replace(/ /g, ' ')
}

/** 6281234567890 → "0812-3456-7890" (tampilan lokal). */
export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return '-'
  const local = phone.startsWith('62') ? `0${phone.slice(2)}` : phone
  return local.replace(/^(\d{4})(\d{4})(\d+)$/, '$1-$2-$3')
}

export function waLink(phone: string, text?: string): string {
  const base = `https://wa.me/${phone}`
  return text ? `${base}?text=${encodeURIComponent(text)}` : base
}

/** ISO timestamp → "9 Des 2026 14.30" di zona toko. */
export function formatDateTime(iso: string | null | undefined, timeZone = 'Asia/Jakarta'): string {
  if (!iso) return '-'
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone,
  }).format(new Date(iso))
}

/** "50.000" / "50000" / "Rp 50.000" → 50000; kosong → 0; tidak valid → NaN */
export function parseAmount(value: string): number {
  const digits = value.replace(/[^\d]/g, '')
  if (!value.trim()) return 0
  return digits ? Number(digits) : Number.NaN
}

/** "2026-12-12" → "Sab, 12 Des 2026" */
export function formatDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '-'
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(`${isoDate.slice(0, 10)}T00:00:00Z`))
}
