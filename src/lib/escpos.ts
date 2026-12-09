// Dokumen cetak thermal (58mm = 32 kolom, 80mm = 48 kolom) + encoder ESC/POS.
// Dokumen yang sama dipakai untuk pratinjau di layar dan untuk byte ke printer.

export type PaperSize = '58' | '80' | '80-42'
/** Jumlah karakter per baris (Font A 12x24) untuk tiap lebar kertas. */
export const PAPER_COLS: Record<PaperSize, number> = { '58': 32, '80': 48, '80-42': 42 }
export const PAPER_LABEL: Record<PaperSize, string> = {
  '58': '58 mm (32 karakter)',
  '80': '80 mm (48 karakter)',
  '80-42': '80 mm (42 karakter)',
}

export type PrintLine =
  | { kind: 'text'; text: string; align?: 'left' | 'center'; bold?: boolean; /** lebar & tinggi ganda (setengah jumlah kolom) */ big?: boolean }
  | { kind: 'qr'; data: string }
  | { kind: 'feed'; lines: number }
  | { kind: 'cut' }

/** Printer thermal murah hanya aman untuk ASCII: buang aksen & ganti simbol umum. */
export function toPrinterText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[·•]/g, '-')
    .replace(/[→]/g, '>')
    .replace(/[–—]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[  ]/g, ' ')
    .replace(/[^\x20-\x7e]/g, '')
}

/** Pecah teks per kata agar muat `width` kolom (kata yang terlalu panjang dipotong paksa). */
export function wrap(text: string, width: number): string[] {
  const out: string[] = []
  for (const paragraph of toPrinterText(text).split('\n')) {
    // Indentasi di awal dipertahankan, juga untuk baris lanjutan.
    const indent = paragraph.match(/^ */)![0].slice(0, width - 1)
    const inner = width - indent.length
    const start = out.length
    let line = ''
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      let w = word
      while (w.length > inner) {
        if (line) {
          out.push(line)
          line = ''
        }
        out.push(w.slice(0, inner))
        w = w.slice(inner)
      }
      if (!line) line = w
      else if (line.length + 1 + w.length <= inner) line += ` ${w}`
      else {
        out.push(line)
        line = w
      }
    }
    out.push(line)
    for (let i = start; i < out.length; i++) out[i] = indent + out[i]
  }
  return out
}

/** Kiri & kanan dalam satu baris; kalau tidak muat, kiri dibungkus dan kanan di baris terakhir. */
export function row(left: string, right: string, width: number): string[] {
  const r = toPrinterText(right)
  const lines = wrap(left, width)
  const last = lines[lines.length - 1]
  if (last.length + 1 + r.length <= width) {
    lines[lines.length - 1] = last + ' '.repeat(width - last.length - r.length) + r
  } else {
    lines.push(r.padStart(width))
  }
  return lines
}

// ---------- Encoder ESC/POS ----------
const ESC = 0x1b
const GS = 0x1d
const LF = 0x0a

function qrBytes(data: string): number[] {
  const payload = Array.from(new TextEncoder().encode(toPrinterText(data)))
  const len = payload.length + 3
  return [
    GS, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00, // model 2
    GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, 0x06, // ukuran modul 6
    GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x31, // koreksi error M
    GS, 0x28, 0x6b, len & 0xff, len >> 8, 0x31, 0x50, 0x30, ...payload, // simpan data
    GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30, // cetak
  ]
}

export function encodeEscPos(lines: PrintLine[]): Uint8Array {
  // init + paksa Font A (12x24): sebagian printer memakai Font B kecil sebagai bawaan,
  // sehingga 32/48 karakter hanya mengisi setengah/¾ lebar kertas.
  const out: number[] = [ESC, 0x40, ESC, 0x4d, 0x00]
  const ascii = (s: string) => out.push(...Array.from(s, (c) => c.charCodeAt(0)))
  for (const line of lines) {
    switch (line.kind) {
      case 'text':
        out.push(ESC, 0x61, line.align === 'center' ? 1 : 0)
        out.push(ESC, 0x45, line.bold ? 1 : 0)
        out.push(GS, 0x21, line.big ? 0x11 : 0x00)
        ascii(toPrinterText(line.text))
        out.push(LF)
        break
      case 'qr':
        out.push(ESC, 0x61, 1, ...qrBytes(line.data), LF)
        break
      case 'feed':
        out.push(ESC, 0x64, line.lines)
        break
      case 'cut':
        out.push(GS, 0x56, 0x42, 0x00) // potong sebagian; printer tanpa pisau mengabaikan
        break
    }
  }
  out.push(ESC, 0x61, 0, ESC, 0x45, 0, GS, 0x21, 0)
  return Uint8Array.from(out)
}

// ---------- Pembantu membuat dokumen (sesuai lebar kertas) ----------
type TextOpts = Omit<Extract<PrintLine, { kind: 'text' }>, 'kind' | 'text'>

export function printDoc(cols: number) {
  return {
    cols,
    text: (t: string, opts: TextOpts = {}): PrintLine[] =>
      wrap(t, opts.big ? Math.floor(cols / 2) : cols).map((l) => ({ kind: 'text', text: l, ...opts })),
    rows: (left: string, right: string, bold = false): PrintLine[] =>
      row(left, right, cols).map((l) => ({ kind: 'text', text: l, bold })),
    rule: (): PrintLine => ({ kind: 'text', text: '-'.repeat(cols) }),
  }
}

/**
 * Cetakan tes lebar: deretan angka sepanjang 64 karakter tanpa dibungkus.
 * Printer melipat sendiri baris yang kepanjangan, jadi angka terakhir di baris pertama
 * = jumlah karakter yang muat per baris.
 */
export function rulerTest(): PrintLine[] {
  const units = Array.from({ length: 64 }, (_, i) => String((i + 1) % 10)).join('')
  const tens = Array.from({ length: 64 }, (_, i) => ((i + 1) % 10 === 0 ? String((i + 1) / 10) : '.')).join('')
  return [
    { kind: 'text', text: 'TES LEBAR KERTAS', bold: true },
    { kind: 'text', text: tens },
    { kind: 'text', text: units },
    { kind: 'feed', lines: 1 },
    { kind: 'text', text: 'Lihat baris angka di atas: angka' },
    { kind: 'text', text: 'terakhir sebelum turun baris =' },
    { kind: 'text', text: 'jumlah karakter per baris.' },
    { kind: 'feed', lines: 3 },
    { kind: 'cut' },
  ]
}
