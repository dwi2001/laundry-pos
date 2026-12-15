import type { ReactNode } from 'react'

export interface TabOption<T extends string> {
  value: T
  label: ReactNode
  /** Angka kecil di samping label (mis. jumlah layanan terpilih); disembunyikan jika 0/undefined. */
  badge?: number
}

const SIZE = {
  md: { list: 'rounded-2xl bg-slate-200/70 p-1', tab: 'rounded-xl px-3 py-2' },
  sm: { list: 'rounded-lg bg-slate-100 p-1', tab: 'rounded-md px-2 py-1.5' },
}

/** Tab segmen (pilih satu). */
export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
  className = '',
}: {
  options: TabOption<T>[]
  value: T
  onChange: (value: T) => void
  size?: keyof typeof SIZE
  className?: string
}) {
  return (
    <div role="tablist" className={`flex gap-1 ${SIZE[size].list} ${className}`}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={`flex-1 text-sm font-medium transition ${SIZE[size].tab} ${
            value === o.value ? 'bg-white text-brand shadow-sm shadow-slate-900/10' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {o.label}
          {!!o.badge && <span className="ml-1 rounded-full bg-brand px-1.5 text-xs text-white">{o.badge}</span>}
        </button>
      ))}
    </div>
  )
}
