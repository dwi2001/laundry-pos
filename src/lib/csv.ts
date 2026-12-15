/**
 * Parser CSV kecil (RFC 4180): kutip ganda, "" di dalam kutip, CRLF, BOM.
 * Pemisah dideteksi otomatis dari baris header: koma, titik koma (Excel lokal Indonesia), atau tab.
 */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, '')
  const delimiter = detectDelimiter(src)
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false

  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = false
      } else field += c
    } else if (c === '"' && field === '') quoted = true
    else if (c === delimiter) {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  if (field !== '' || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

function detectDelimiter(src: string): string {
  const header = src.slice(0, src.search(/\r|\n|$/))
  const counts = [',', ';', '\t'].map((d) => [d, header.split(d).length] as const)
  return counts.sort((a, b) => b[1] - a[1])[0][0]
}

/** Kunci header untuk dicocokkan: huruf kecil, tanpa spasi/tanda baca ("No WA" = "no. wa" = "nowa"). */
export const headerKey = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, '')

/** Baris data sebagai objek per header (kunci = headerKey), dengan nomor baris di file (header = baris 1). */
export interface CsvRecord {
  line: number
  get: (...names: string[]) => string
}

export function toRecords(rows: string[][]): { headers: Set<string>; records: CsvRecord[] } {
  const [head = [], ...body] = rows
  const index = new Map(head.map((h, i) => [headerKey(h), i] as const))
  const records = body
    .map((cells, i) => ({ cells, line: i + 2 }))
    .filter(({ cells }) => cells.some((c) => c.trim() !== ''))
    .map(({ cells, line }) => ({
      line,
      get: (...names: string[]) => {
        for (const n of names) {
          const idx = index.get(headerKey(n))
          if (idx !== undefined) return (cells[idx] ?? '').trim()
        }
        return ''
      },
    }))
  return { headers: new Set(index.keys()), records }
}

/** "Rp 35.000", "35000", "35,000", "35.000,00" → 35000. Kosong → null; tidak valid → NaN. */
export function parseMoney(input: string): number | null {
  let s = input.replace(/rp/i, '').replace(/\s/g, '')
  if (s === '' || s === '-') return null
  if (!/^[\d.,]+$/.test(s)) return Number.NaN
  s = s.replace(/[.,]\d{1,2}$/, (m) => (/[.,]\d{3}/.test(s) || m.length === 3 ? '' : m)) // buang desimal sen
  return Number(s.replace(/[.,]/g, ''))
}

/** "2026-12-08", "08/12/2026", "8-12-26", "08/12/2026 10:00" → "2026-12-08". Format hari/bulan/tahun. */
export function parseDate(input: string): string | null {
  const s = input.trim()
  let y: number, m: number, d: number
  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s)
  if (match) [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])]
  else if ((match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})\b/.exec(s))) {
    ;[d, m, y] = [Number(match[1]), Number(match[2]), Number(match[3])]
    if (y < 100) y += 2000
  } else return null
  const date = new Date(Date.UTC(y, m - 1, d))
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null
  return date.toISOString().slice(0, 10)
}

/** Ya/Tidak → boolean; kosong → fallback; selain itu null (tidak valid). */
export function parseYesNo(input: string, fallback: boolean): boolean | null {
  const s = input.trim().toLowerCase()
  if (s === '') return fallback
  if (['ya', 'y', 'yes', 'true', '1', 'aktif'].includes(s)) return true
  if (['tidak', 't', 'n', 'no', 'false', '0', 'nonaktif'].includes(s)) return false
  return null
}
