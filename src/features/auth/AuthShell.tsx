import type { ReactNode } from 'react'
import { cardClass } from '../../components/ui/styles'

/** Kerangka halaman di luar aplikasi (login, lupa & reset password): logo + kartu di tengah. */
export function AuthShell({ subtitle, children, footer }: { subtitle: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="flex min-h-full items-center justify-center bg-canvas p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-brand-dark text-xl font-bold text-white shadow-lg shadow-brand/30">
            LP
          </div>
          <h1 className="mt-3 text-xl font-semibold text-slate-900">Laundry POS</h1>
          <p className="text-sm text-slate-500">{subtitle}</p>
        </div>
        <div className={cardClass('lg')}>{children}</div>
        {footer && <div className="mt-4 text-center text-sm text-slate-500">{footer}</div>}
      </div>
    </div>
  )
}
