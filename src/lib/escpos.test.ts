import { describe, expect, it } from 'vitest'
import { encodeEscPos, printDoc, row, rulerTest, toPrinterText, wrap } from './escpos'

describe('toPrinterText', () => {
  it('aksen & simbol jadi ASCII', () => {
    expect(toPrinterText('Café · Express → Selesai — “ok”')).toBe('Cafe - Express > Selesai - "ok"')
    expect(toPrinterText('Rp 55.000 🙏')).toBe('Rp 55.000 ')
  })
})

describe('wrap', () => {
  it('membungkus per kata', () => {
    expect(wrap('Jl. Mawar Merah No. 12 RT 03 RW 04 Kebayoran', 20)).toEqual(['Jl. Mawar Merah No.', '12 RT 03 RW 04', 'Kebayoran'])
  })
  it('indentasi dipertahankan di semua baris', () => {
    expect(wrap('  Unyellowing Sol Premium', 16)).toEqual(['  Unyellowing', '  Sol Premium'])
  })
  it('kata terlalu panjang dipotong', () => {
    expect(wrap('https://laundry.example/s/abcdefghij', 16)).toEqual(['https://laundry.', 'example/s/abcdef', 'ghij'])
  })
})

describe('row', () => {
  it('kanan rata kanan dalam 32 kolom', () => {
    const [line] = row('Deep Clean', 'Rp 82.500', 32)
    expect(line).toHaveLength(32)
    expect(line).toBe(`Deep Clean${' '.repeat(13)}Rp 82.500`)
  })
  it('kiri panjang → kanan tetap di baris terakhir', () => {
    expect(row('Unyellowing Sol + Repaint Midsole Premium', 'Rp 112.500', 32)).toEqual([
      'Unyellowing Sol + Repaint',
      'Midsole Premium       Rp 112.500',
    ])
  })
})

describe('printDoc', () => {
  it('garis & rata kanan mengikuti lebar kertas 80mm', () => {
    const doc = printDoc(48)
    expect(doc.rule()).toEqual({ kind: 'text', text: '-'.repeat(48) })
    expect((doc.rows('TOTAL', 'Rp 280.000')[0] as { text: string }).text).toHaveLength(48)
    expect(doc.text('LS-261209-004-AB', { big: true })).toHaveLength(1)
  })
})

describe('rulerTest', () => {
  it('64 kolom angka, puluhan ditandai', () => {
    const [, tens, units] = rulerTest() as { text: string }[]
    expect(units.text).toHaveLength(64)
    expect(units.text.slice(0, 12)).toBe('123456789012')
    expect(tens.text.slice(0, 20)).toBe('.........1.........2')
    expect(tens.text.slice(32, 40)).toBe('.......4')
  })
})

describe('encodeEscPos', () => {
  it('init, teks tebal/besar, garis & potong', () => {
    const bytes = Array.from(encodeEscPos([{ kind: 'text', text: 'Hai', bold: true, big: true }, { kind: 'cut' }]))
    expect(bytes.slice(0, 5)).toEqual([0x1b, 0x40, 0x1b, 0x4d, 0x00]) // init + Font A
    expect(bytes).toEqual(expect.arrayContaining([0x1b, 0x45, 1, 0x1d, 0x21, 0x11, 0x48, 0x61, 0x69, 0x0a]))
    expect(bytes.join(',')).toContain([0x1d, 0x56, 0x42, 0x00].join(','))
  })
  it('QR menyimpan panjang data dengan benar', () => {
    const bytes = Array.from(encodeEscPos([{ kind: 'qr', data: 'abc' }]))
    const store = bytes.join(',').indexOf([0x1d, 0x28, 0x6b, 6, 0, 0x31, 0x50, 0x30, 0x61, 0x62, 0x63].join(','))
    expect(store).toBeGreaterThan(-1)
  })
})
