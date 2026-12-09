const inputBase =
  'block w-full rounded-lg border border-slate-300 bg-white text-base outline-none ' +
  'focus:border-brand focus:ring-2 focus:ring-brand/20 aria-invalid:border-red-500 disabled:bg-slate-100'

/** Input standar. */
export const inputClass = `${inputBase} px-3 py-2.5`

/** Input rapat untuk form padat di HP (form order). */
export const inputSmClass = `${inputBase} px-2.5 py-2`

// ---------- Tombol ----------
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success'
type Size = 'sm' | 'md'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand text-white hover:bg-brand/90',
  secondary: 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
  ghost: 'text-brand hover:bg-brand/10',
  danger: 'bg-red-600 text-white hover:bg-red-700',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700',
}

export interface ButtonStyle {
  variant?: Variant
  size?: Size
  className?: string
}

/** Kelas tombol, dipakai bersama oleh <Button>, <ButtonLink>, dan <WhatsAppButton>. */
export function buttonClass({ variant = 'primary', size = 'md', className = '' }: ButtonStyle = {}): string {
  const sizing = size === 'sm' ? 'px-3 py-1.5 text-sm' : 'px-4 py-2.5'
  return `inline-flex items-center justify-center gap-1.5 rounded-lg font-medium disabled:cursor-not-allowed disabled:opacity-60 ${sizing} ${VARIANTS[variant]} ${className}`
}

// ---------- Kartu ----------
export type CardPadding = 'md' | 'lg'

/** Kelas kartu putih standar; untuk elemen khusus (mis. <form>) yang tidak lewat <Card>. */
export function cardClass(padding: CardPadding = 'md', className = ''): string {
  return `rounded-xl border border-slate-200 bg-white ${padding === 'lg' ? 'p-6' : 'p-4'} ${className}`
}
