import type { ReactNode } from 'react'

/** Kotak "belum ada data / tidak ditemukan". */
export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-2xl border-2 border-dashed border-slate-200 bg-white/50 p-8 text-center text-sm text-slate-500">{children}</p>
  )
}
