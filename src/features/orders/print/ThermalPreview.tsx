import type { PrintLine } from '../../../lib/escpos'

/** Pratinjau kertas thermal: 1 karakter = 1 kolom monospace, teks besar = 2x lebar & tinggi. */
export function ThermalPreview({ lines, cols }: { lines: PrintLine[]; cols: number }) {
  return (
    <div className="no-scrollbar max-h-[55vh] overflow-auto rounded-xl bg-slate-100 p-3">
      <div
        aria-label="Pratinjau cetak"
        className="mx-auto bg-white px-2 py-3 font-mono leading-[1.35] text-black shadow"
        // Huruf mengecil agar seluruh lebar kertas (32/48 kolom) muat di layar HP; 1ch ≈ 0,6em monospace.
        style={{ width: `calc(${cols}ch + 1rem)`, fontSize: `min(12px, calc((100vw - 7rem) / ${cols * 0.6}))` }}
      >
        {lines.map((l, i) => {
          switch (l.kind) {
            case 'text':
              return (
                <div
                  key={i}
                  className={`whitespace-pre ${l.align === 'center' ? 'text-center' : ''} ${l.bold ? 'font-bold' : ''} ${l.big ? 'text-[2em] leading-tight' : ''}`}
                >
                  {l.text || ' '}
                </div>
              )
            case 'qr':
              return (
                <div key={i} className="my-1 flex justify-center">
                  <div className="flex size-24 items-center justify-center border-2 border-dashed border-slate-400 text-[10px] text-slate-500">
                    QR link status
                  </div>
                </div>
              )
            case 'feed':
              return <div key={i} style={{ height: `${l.lines * 0.6}em` }} />
            case 'cut':
              return <div key={i} className="-mx-2 my-2 border-t-2 border-dashed border-slate-300" aria-label="potong" />
          }
        })}
      </div>
    </div>
  )
}
