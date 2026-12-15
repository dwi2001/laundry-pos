import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Field } from '../../components/ui/Field'
import { inputClass } from '../../components/ui/styles'
import { useAuth } from './auth-context'
import { AuthShell } from './AuthShell'
import { PasswordField } from './PasswordField'
import { homePathForRole, safeRedirect } from './roles'

const schema = z.object({
  email: z.email('Format email tidak valid'),
  password: z.string().min(1, 'Password wajib diisi'),
})
type FormValues = z.infer<typeof schema>

export default function LoginPage() {
  const { status, profile, signIn } = useAuth()
  const [params] = useSearchParams()
  const [submitError, setSubmitError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  if (status === 'signed_in' || status === 'no_profile' || status === 'error') {
    const target = safeRedirect(params.get('redirect')) ?? (profile ? homePathForRole(profile.role) : '/')
    return <Navigate to={target} replace />
  }

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setSubmitError(null)
    try {
      await signIn(email, password)
      // Navigasi terjadi otomatis setelah sesi & profil termuat (lihat kondisi di atas).
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal masuk.')
    }
  })

  return (
    <AuthShell subtitle="Masuk untuk melanjutkan" footer="Belum punya akun? Hubungi owner toko.">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {status === 'unconfigured' && (
          <p role="alert" className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
            Supabase belum dikonfigurasi. Isi <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code>.
          </p>
        )}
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

        <div>
          <PasswordField id="password" label="Password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
          <div className="mt-1.5 text-right">
            <Link to="/lupa-password" className="text-sm font-medium text-brand">
              Lupa password?
            </Link>
          </div>
        </div>

        <Button type="submit" className="w-full" disabled={isSubmitting || status === 'unconfigured' || status === 'loading'}>
          {isSubmitting ? 'Memproses…' : 'Masuk'}
        </Button>
      </form>
    </AuthShell>
  )
}
