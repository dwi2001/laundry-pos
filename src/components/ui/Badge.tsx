import type { ReactNode } from 'react'

export function Badge({ tone, children }: { tone?: string; children: ReactNode }) {
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${tone ?? 'bg-slate-100 text-slate-700'}`}>
      {children}
    </span>
  )
}
