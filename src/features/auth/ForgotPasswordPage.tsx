import { useState } from 'react'
import { Link } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { requestPasswordReset } from '../../api/auth'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Field } from '../../components/ui/Field'
import { inputClass } from '../../components/ui/styles'
import { AuthShell } from './AuthShell'

const schema = z.object({ email: z.email('Format email tidak valid') })

export default function ForgotPasswordPage() {
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<{ email: string }>({ resolver: zodResolver(schema) })

  const onSubmit = handleSubmit(async ({ email }) => {
    setSubmitError(null)
    try {
      await requestPasswordReset(email)
      setSentTo(email.trim())
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal mengirim email.')
    }
  })

  return (
    <AuthShell subtitle="Lupa password" footer={<Link to="/login" className="font-medium text-brand">← Kembali ke halaman masuk</Link>}>
      {sentTo ? (
        <div className="space-y-3 text-sm" role="status">
          <p className="rounded-xl bg-emerald-50 px-3.5 py-3 text-emerald-800">
            Kalau <b>{sentTo}</b> terdaftar, link untuk membuat password baru sudah dikirim ke email itu. Cek juga folder spam.
          </p>
          <p className="text-slate-500">Link berlaku 1 jam dan hanya bisa dipakai sekali.</p>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <p className="text-sm text-slate-600">Masukkan email akun Anda. Kami kirim link untuk membuat password baru.</p>
          {submitError && <Alert>{submitError}</Alert>}
          <Field id="email" label="Email" error={errors.email?.message}>
            <input
              id="email"
              type="email"
              autoComplete="username"
              inputMode="email"
              autoCapitalize="none"
              aria-invalid={Boolean(errors.email)}
              className={inputClass}
              {...register('email')}
            />
          </Field>
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Mengirim…' : 'Kirim link reset'}
          </Button>
          <p className="text-xs text-slate-500">
            Email akun karyawan sering bukan email aktif. Kalau tidak menerima email, minta owner reset password lewat Master → Pengguna.
          </p>
        </form>
      )}
    </AuthShell>
  )
}
