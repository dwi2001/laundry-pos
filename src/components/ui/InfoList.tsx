import type { ReactNode } from 'react'

export interface InfoItem {
  label: ReactNode
  value: ReactNode
  /** Tebalkan baris (mis. Total, Sisa tagihan). */
  strong?: boolean
  /** Kelas tambahan untuk nilai (mis. warna merah/hijau). */
  valueClassName?: string
}

type Variant = 'spread' | 'divided' | 'columns'

const ROW: Record<Variant, string> = {
  spread: 'flex justify-between gap-3',
  divided: 'flex justify-between gap-4 py-2',
  columns: 'flex gap-3',
}
const LIST: Record<Variant, string> = {
  spread: 'space-y-1',
  divided: 'divide-y divide-slate-100',
  columns: 'space-y-1',
}
const LABEL: Record<Variant, string> = {
  spread: 'text-slate-500',
  divided: 'text-slate-500',
  columns: 'w-28 shrink-0',
}
const VALUE: Record<Variant, string> = {
  spread: 'text-right tabular-nums',
  divided: 'text-right font-medium',
  columns: 'min-w-0 break-words font-medium',
}

/**
 * Daftar label–nilai (<dl>).
 * spread: label kiri, nilai kanan · divided: + garis pemisah · columns: label lebar tetap, nilai di sampingnya.
 */
export function InfoList({
  items,
  variant = 'spread',
  className = '',
  labelClassName = '',
}: {
  items: InfoItem[]
  variant?: Variant
  className?: string
  labelClassName?: string
}) {
  return (
    <dl className={`${LIST[variant]} ${className}`}>
      {items.map((it, i) => (
        <div key={i} className={`${ROW[variant]} ${it.strong ? 'font-semibold' : ''}`}>
          <dt className={`${LABEL[variant]} ${labelClassName}`}>{it.label}</dt>
          <dd className={`${VALUE[variant]} ${it.valueClassName ?? ''}`}>{it.value}</dd>
        </div>
      ))}
    </dl>
  )
}
