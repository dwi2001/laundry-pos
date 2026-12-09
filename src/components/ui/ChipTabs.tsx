import type { ReactNode } from 'react'

export interface ChipOption<T extends string> {
  value: T
  label: ReactNode
  /** Jumlah di samping label (mis. jumlah barang per status). */
  count?: number
}

/** Filter berbentuk chip yang bisa di-scroll horizontal (cocok untuk banyak pilihan di HP). */
export function ChipTabs<T extends string>({
  options,
  value,
  onChange,
  className = '',
}: {
  options: ChipOption<T>[]
  value: T
  onChange: (value: T) => void
  className?: string
}) {
  return (
    <div className={`flex gap-2 overflow-x-auto pb-1 ${className}`}>
      {options.map((o) => {
        const active = value === o.value
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={`shrink-0 rounded-full border px-3 py-1 text-sm ${
              active ? 'border-brand bg-brand text-white' : 'border-slate-300 bg-white text-slate-700'
            }`}
          >
            {o.label}
            {o.count !== undefined && (
              <span className={`ml-1.5 tabular-nums ${active ? 'text-white/80' : 'text-slate-400'}`}>{o.count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
