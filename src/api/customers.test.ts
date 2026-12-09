import { describe, expect, it } from 'vitest'
import { buildCustomerSearch } from './customers'

describe('buildCustomerSearch', () => {
  it('kosong → tanpa filter', () => {
    expect(buildCustomerSearch('   ')).toBeNull()
  })
  it('nama saja', () => {
    expect(buildCustomerSearch('budi')).toBe('name.ilike."*budi*"')
  })
  it('no. HP lokal dinormalisasi', () => {
    expect(buildCustomerSearch('0812')).toBe('name.ilike."*0812*",phone.like."*62812*"')
  })
  it('potongan no. HP di tengah tetap dicari apa adanya', () => {
    expect(buildCustomerSearch('4567')).toBe('name.ilike."*4567*",phone.like."*4567*"')
  })
  it('nama dengan spasi', () => {
    expect(buildCustomerSearch('budi santoso')).toBe('name.ilike."*budi santoso*"')
  })
  it('karakter sintaks PostgREST dibuang', () => {
    expect(buildCustomerSearch('a,b)(c*')).toBe('name.ilike."*a b  c*"')
  })
})
