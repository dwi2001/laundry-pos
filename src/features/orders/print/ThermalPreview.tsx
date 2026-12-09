import { PAPER_COLS, type PrintLine } from '../../../lib/escpos'

/** Pratinjau kertas 58mm: 1 karakter = 1 kolom monospace, teks besar = 2x lebar & tinggi. */
export function ThermalPreview({ lines }: { lines: PrintLine[] }) {
  return (
    <div className="max-h-[55vh] overflow-auto rounded-lg bg-slate-100 p-3">
      <div
        aria-label="Pratinjau cetak"
        className="mx-auto bg-white px-2 py-3 font-mono text-[12px] leading-[1.35] text-black shadow"
        style={{ width: `calc(${PAPER_COLS}ch + 1rem)` }}
      >
        {lines.map((l, i) => {
          switch (l.kind) {
            case 'text':
              return (
                <div
                  key={i}
                  className={`whitespace-pre ${l.align === 'center' ? 'text-center' : ''} ${l.bold ? 'font-bold' : ''} ${l.big ? 'text-[24px] leading-tight' : ''}`}
                >
                  {l.text || ' '}
                </div>
              )
            case 'rule':
              return <div key={i} className="whitespace-pre">{'-'.repeat(PAPER_COLS)}</div>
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
