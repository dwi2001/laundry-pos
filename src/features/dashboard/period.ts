export type PeriodKey = 'today' | '7d' | 'month' | 'last_month'

export const PERIOD_LABEL: Record<PeriodKey, string> = {
  today: 'Hari ini',
  '7d': '7 hari',
  month: 'Bulan ini',
  last_month: 'Bulan lalu',
}

export const PERIODS = Object.keys(PERIOD_LABEL) as PeriodKey[]

/** Tanggal hari ini (YYYY-MM-DD) di zona waktu toko. */
export function todayIn(timeZone: string, now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

const iso = (d: Date) => d.toISOString().slice(0, 10)
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d))

/** Rentang tanggal (inklusif) untuk preset periode, relatif terhadap `today` (YYYY-MM-DD). */
export function periodRange(key: PeriodKey, today: string): { from: string; to: string } {
  const [y, m, d] = today.split('-').map(Number)
  switch (key) {
    case 'today':
      return { from: today, to: today }
    case '7d':
      return { from: iso(utc(y, m - 1, d - 6)), to: today }
    case 'month':
      return { from: iso(utc(y, m - 1, 1)), to: today }
    case 'last_month':
      return { from: iso(utc(y, m - 2, 1)), to: iso(utc(y, m - 1, 0)) }
  }
}
