import { useEffect } from 'react'

/** Notifikasi singkat (berhasil) yang hilang sendiri. Untuk error yang perlu perhatian pakai ResultModal. */
export function Toast({ message, onDone, duration = 2500 }: { message: string | null; onDone: () => void; duration?: number }) {
  useEffect(() => {
    if (!message) return
    const t = setTimeout(onDone, duration)
    return () => clearTimeout(t)
  }, [message, onDone, duration])

  if (!message) return null
  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 mx-auto max-w-sm rounded-2xl bg-slate-900/90 px-4 py-3 text-center text-sm text-white shadow-xl backdrop-blur"
    >
      ✓ {message}
    </div>
  )
}
