import type { ReactNode } from 'react'
import { cardClass } from '../ui/styles'

export function FullScreenMessage({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-full items-center justify-center bg-slate-50 p-6">
      <div className={cardClass('lg', 'w-full max-w-sm text-center shadow-sm')}>
        <p className="font-medium text-slate-900">{title}</p>
        {children && <div className="mt-3 space-y-3 text-sm text-slate-600">{children}</div>}
      </div>
    </div>
  )
}
