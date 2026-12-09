// Kalkulasi harga di sisi klien. HARUS sama dengan create_order + kolom generated line_total di database:
//   line_total = round(unit_price * qty * (1 + surcharge_rate))
//   hari express = ceil(hari / 2); estimasi = tanggal terima (zona toko) + hari terlama.
// Angka final tetap dihitung database; ini hanya untuk pratinjau di form.

export interface PricedService {
  price: number
  estimated_days: number
}

export function lineTotal(price: number, qty: number, surchargeRate: number): number {
  return Math.round(price * qty * (1 + surchargeRate))
}

export function serviceDays(days: number, isExpress: boolean): number {
  return isExpress ? Math.ceil(days / 2) : days
}

export interface OrderQuote {
  subtotal: number
  discount: number
  total: number
  maxDays: number
}

export function quoteOrder(
  items: PricedService[][],
  { isExpress, expressRate, discount }: { isExpress: boolean; expressRate: number; discount: number },
): OrderQuote {
  const rate = isExpress ? expressRate : 0
  let subtotal = 0
  let maxDays = 0
  for (const services of items) {
    for (const s of services) {
      subtotal += lineTotal(s.price, 1, rate)
      maxDays = Math.max(maxDays, serviceDays(s.estimated_days, isExpress))
    }
  }
  const safeDiscount = Number.isFinite(discount) && discount > 0 ? discount : 0
  return { subtotal, discount: safeDiscount, total: subtotal - safeDiscount, maxDays }
}

/** Tanggal hari ini (YYYY-MM-DD) di zona waktu toko, ditambah n hari. */
export function addDaysInZone(days: number, timeZone = 'Asia/Jakarta', now = new Date()): string {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
  const d = new Date(`${today}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** "2026-12-12" → "Sab, 12 Des 2026" */
export function formatDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '-'
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(`${isoDate.slice(0, 10)}T00:00:00Z`))
}
