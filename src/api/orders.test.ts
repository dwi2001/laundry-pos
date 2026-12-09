import { describe, expect, it } from 'vitest'
import { buildOrderSearch } from './orders'

describe('buildOrderSearch', () => {
  it('kosong → tanpa filter', () => {
    expect(buildOrderSearch('  ')).toBeNull()
  })
  it('nomor nota / nama', () => {
    expect(buildOrderSearch('ls-2612')).toBe('order_number.ilike."*ls-2612*",customer_name.ilike."*ls-2612*",customer_phone.like."*2612*"')
    expect(buildOrderSearch('budi')).toBe('order_number.ilike."*budi*",customer_name.ilike."*budi*"')
  })
  it('no. HP dinormalisasi & karakter berbahaya dibuang', () => {
    expect(buildOrderSearch('0812,(x)')).toBe(
      'order_number.ilike."*0812  x*",customer_name.ilike."*0812  x*",customer_phone.like."*62812*"',
    )
  })
})
