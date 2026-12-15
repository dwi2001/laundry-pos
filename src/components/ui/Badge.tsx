import type { ReactNode } from 'react'

export function Badge({ tone, children }: { tone?: string; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-current/10 ring-inset ${tone ?? 'bg-slate-100 text-slate-700'}`}>
      {children}
    </span>
  )
}
