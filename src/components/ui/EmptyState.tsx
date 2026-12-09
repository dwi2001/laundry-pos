import type { ReactNode } from 'react'

/** Kotak "belum ada data / tidak ditemukan". */
export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">{children}</p>
  )
}
