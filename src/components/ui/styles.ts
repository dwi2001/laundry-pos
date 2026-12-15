const inputBase =
  'block w-full rounded-lg border border-slate-200 bg-white text-base shadow-[inset_0_1px_2px_rgb(15_23_42/0.04)] outline-none ' +
  'transition placeholder:text-slate-400 focus:border-brand focus:ring-4 focus:ring-brand/10 ' +
  'aria-invalid:border-red-400 aria-invalid:focus:ring-red-500/10 disabled:bg-slate-100'

/** Input standar. */
export const inputClass = `${inputBase} px-3 py-2.5`

/** Input rapat untuk form padat di HP (form order). */
export const inputSmClass = `${inputBase} px-2.5 py-2`

// ---------- Tombol ----------
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success'
type Size = 'sm' | 'md'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand text-white shadow-sm shadow-brand/30 hover:bg-brand-dark',
  secondary: 'border border-slate-200 bg-white text-slate-700 shadow-sm shadow-slate-900/5 hover:bg-slate-50',
  ghost: 'text-brand hover:bg-brand/10',
  danger: 'bg-red-600 text-white shadow-sm shadow-red-600/30 hover:bg-red-700',
  success: 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30 hover:bg-emerald-700',
}

export interface ButtonStyle {
  variant?: Variant
  size?: Size
  className?: string
}

/** Kelas tombol, dipakai bersama oleh <Button>, <ButtonLink>, dan <WhatsAppButton>. */
export function buttonClass({ variant = 'primary', size = 'md', className = '' }: ButtonStyle = {}): string {
  const sizing = size === 'sm' ? 'rounded-lg px-3 py-1.5 text-sm' : 'rounded-xl px-4 py-2.5'
  return `inline-flex items-center justify-center gap-1.5 font-medium transition active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 ${sizing} ${VARIANTS[variant]} ${className}`
}

// ---------- Kartu ----------
export type CardPadding = 'md' | 'lg'

/** Kelas kartu putih standar; untuk elemen khusus (mis. <form>) yang tidak lewat <Card>. */
export function cardClass(padding: CardPadding = 'md', className = ''): string {
  return `surface rounded-2xl ${padding === 'lg' ? 'p-6' : 'p-4'} ${className}`
}
