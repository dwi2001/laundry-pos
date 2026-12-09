import { normalizePhone } from './phone'

/** Buang karakter yang punya arti khusus di sintaks filter PostgREST `or=(…)`. */
export function cleanSearchTerm(term: string): string {
  return term.replace(/[,()*%\\:"]/g, ' ').trim()
}

/** Potongan no. HP untuk pencarian (≥3 digit). "0812…" → "62812…", "5678" → "5678". */
export function phoneFragment(term: string): string | null {
  const digits = term.replace(/\D/g, '')
  if (digits.length < 3) return null
  return digits.startsWith('0') || digits.startsWith('62') ? normalizePhone(digits) : digits
}
