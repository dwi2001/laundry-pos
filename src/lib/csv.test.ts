import { describe, expect, it } from 'vitest'
import { parseCsv, parseDate, parseMoney, parseYesNo, toRecords } from './csv'

describe('parseCsv', () => {
  it('koma, kutip, kutip ganda di dalam kutip, CRLF, BOM', () => {
    expect(parseCsv('﻿a,b\r\n"x, y","say ""hi"""\r\n')).toEqual([['a', 'b'], ['x, y', 'say "hi"']])
  })
  it('titik koma (Excel Indonesia) & baris baru di dalam kutip', () => {
    expect(parseCsv('Nama;Alamat\nBudi;"Jl. A\nNo. 5"')).toEqual([['Nama', 'Alamat'], ['Budi', 'Jl. A\nNo. 5']])
  })
  it('toRecords: header fleksibel, baris kosong dilewati, nomor baris asli', () => {
    const { records } = toRecords(parseCsv('No WA,Nama\n,\n0812,Budi\n'))
    expect(records).toHaveLength(1)
    expect(records[0].line).toBe(3)
    expect(records[0].get('no. wa')).toBe('0812')
    expect(records[0].get('tidak ada', 'NAMA')).toBe('Budi')
  })
})

it.each([
  ['35000', 35000],
  ['Rp 35.000', 35000],
  ['35,000', 35000],
  ['35.000,00', 35000],
  ['35000.00', 35000],
  ['1.250.000', 1250000],
  ['', null],
  ['abc', Number.NaN],
])('parseMoney(%s)', (input, expected) => expect(parseMoney(input)).toEqual(expected))

it.each([
  ['2026-12-08', '2026-12-08'],
  ['08/12/2026', '2026-12-08'],
  ['8-12-26', '2026-12-08'],
  ['08/12/2026 10:30', '2026-12-08'],
  ['31/02/2026', null],
  ['Dec 8', null],
])('parseDate(%s)', (input, expected) => expect(parseDate(input)).toBe(expected))

it('parseYesNo', () => {
  expect(parseYesNo('Ya', false)).toBe(true)
  expect(parseYesNo('tidak', true)).toBe(false)
  expect(parseYesNo('', true)).toBe(true)
  expect(parseYesNo('mungkin', true)).toBeNull()
})
