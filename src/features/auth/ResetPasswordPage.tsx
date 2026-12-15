import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { setNewPassword } from '../../api/auth'
import { Alert } from '../../components/ui/Alert'
import { Button, ButtonLink } from '../../components/ui/Button'
import { Loading } from '../../components/ui/Loading'
import { useAuth } from './auth-context'
import { AuthShell } from './AuthShell'
import { PasswordField } from './PasswordField'
import { newPasswordSchema, type NewPasswordValues } from './passwordSchema'

/** Error dari link reset ada di hash URL, mis. #error=access_denied&error_code=otp_expired. */
function linkError(): string | null {
  const params = new URLSearchParams(window.location.hash.slice(1) || window.location.search)
  if (!params.get('error') && !params.get('error_code')) return null
  return params.get('error_code') === 'otp_expired'
    ? 'Link sudah kedaluwarsa atau sudah pernah dipakai.'
    : (params.get('error_description')?.replace(/\+/g, ' ') ?? 'Link tidak valid.')
}

export default function ResetPasswordPage() {
  const { status, session, endRecovery } = useAuth()
  const navigate = useNavigate()
  const [error] = useState(linkError)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<NewPasswordValues>({ resolver: zodResolver(newPasswordSchema) })

  const onSubmit = handleSubmit(async ({ password }) => {
    setSubmitError(null)
    try {
      await setNewPassword(password)
      endRecovery()
      navigate('/', { replace: true })
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal menyimpan password.')
    }
  })

  const back = <Link to="/login" className="font-medium text-brand">← Kembali ke halaman masuk</Link>

  if (status === 'loading') {
    return (
      <AuthShell subtitle="Buat password baru">
        <Loading label="Memeriksa link…" />
      </AuthShell>
    )
  }

  if (error || !session) {
    return (
      <AuthShell subtitle="Buat password baru" footer={back}>
        <div className="space-y-4">
          <Alert>{error ?? 'Link tidak valid atau sudah kedaluwarsa.'}</Alert>
          <ButtonLink to="/lupa-password" className="w-full">
            Minta link baru
          </ButtonLink>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell subtitle="Buat password baru">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <p className="text-sm text-slate-600">
          Untuk akun <b>{session.user.email}</b>.
        </p>
        {submitError && <Alert>{submitError}</Alert>}
        <PasswordField
          id="new-password"
          label="Password baru"
          autoComplete="new-password"
          error={errors.password?.message}
          hint="Minimal 8 karakter."
          {...register('password')}
        />
        <PasswordField
          id="confirm-password"
          label="Ulangi password baru"
          autoComplete="new-password"
          error={errors.confirm?.message}
          {...register('confirm')}
        />
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Menyimpan…' : 'Simpan password'}
        </Button>
      </form>
    </AuthShell>
  )
}
