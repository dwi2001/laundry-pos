/** Teks status memuat di dalam halaman (untuk layar penuh pakai FullScreenMessage). */
export function Loading({ label = 'Memuat…', className = '' }: { label?: string; className?: string }) {
  return (
    <p role="status" className={`text-sm text-slate-500 ${className}`}>
      {label}
    </p>
  )
}
