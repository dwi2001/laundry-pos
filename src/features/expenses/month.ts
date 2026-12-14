/** "2026-12" → rentang tanggal penuh bulan itu. */
export function monthRange(month: string): { from: string; to: string } {
  const [y, m] = month.split('-').map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, '0')}` }
}

/** "2026-12" → "Desember 2026" */
export function formatMonth(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 1)))
}

/** Geser bulan: shiftMonth("2026-01", -1) → "2025-12" */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + delta, 1))
  return d.toISOString().slice(0, 7)
}

/** Kelompokkan baris per tanggal, urutan tetap seperti input. */
export function groupByDate<T extends { spent_on: string; amount: number }>(rows: T[]) {
  const groups: { date: string; total: number; rows: T[] }[] = []
  for (const row of rows) {
    const last = groups.at(-1)
    if (last?.date === row.spent_on) {
      last.rows.push(row)
      last.total += row.amount
    } else {
      groups.push({ date: row.spent_on, total: row.amount, rows: [row] })
    }
  }
  return groups
}
