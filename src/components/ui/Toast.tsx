import { useEffect } from 'react'

/** Notifikasi singkat yang hilang sendiri; tone error tampil lebih lama. Untuk error yang perlu keputusan pakai ResultModal. */
export function Toast({
  message,
  onDone,
  tone = 'success',
  duration = tone === 'error' ? 7000 : 2500,
}: {
  message: string | null
  onDone: () => void
  tone?: 'success' | 'error'
  duration?: number
}) {
  useEffect(() => {
    if (!message) return
    const t = setTimeout(onDone, duration)
    return () => clearTimeout(t)
  }, [message, onDone, duration])

  if (!message) return null
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      onClick={onDone}
      className={`fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 mx-auto max-w-sm rounded-2xl px-4 py-3 text-center text-sm text-white shadow-xl backdrop-blur ${
        tone === 'error' ? 'bg-red-600/95' : 'bg-slate-900/90'
      }`}
    >
      {tone === 'error' ? '⚠ ' : '✓ '}
      {message}
    </div>
  )
}
