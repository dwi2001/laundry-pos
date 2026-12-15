import type { ReactNode } from 'react'

export function Alert({ tone = 'error', children }: { tone?: 'error' | 'info'; children: ReactNode }) {
  const cls = tone === 'error' ? 'bg-red-50 text-red-700' : 'bg-sky-50 text-sky-800'
  return (
    <p role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl px-3.5 py-2.5 text-sm ring-1 ring-current/10 ring-inset ${cls}`}>
      {children}
    </p>
  )
}
