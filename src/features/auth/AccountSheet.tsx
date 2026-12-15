import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { changePassword } from '../../api/auth'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { InfoList } from '../../components/ui/InfoList'
import { Modal } from '../../components/ui/Modal'
import { useAuth } from './auth-context'
import { PasswordField } from './PasswordField'
import { changePasswordSchema, type ChangePasswordValues } from './passwordSchema'
import { ROLE_LABEL } from './roles'

/** Sheet "Akun": info akun, ganti password sendiri, keluar. */
export function AccountSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { profile, session, signOut } = useAuth()
  const [changing, setChanging] = useState(false)
  const [done, setDone] = useState(false)

  const close = () => {
    setChanging(false)
    setDone(false)
    onClose()
  }

  return (
    <Modal open={open} title={changing ? 'Ganti password' : 'Akun'} onClose={close}>
      {profile && !changing && (
        <div className="space-y-4">
          {done && (
            <p role="status" className="rounded-xl bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
              ✓ Password berhasil diganti. Pakai password baru saat login berikutnya.
            </p>
          )}
          <InfoList
            variant="divided"
            items={[
              { label: 'Nama', value: profile.fullName },
              { label: 'Role', value: ROLE_LABEL[profile.role] },
              { label: 'Email', value: <span className="break-all">{session?.user.email}</span> },
              { label: 'Toko', value: profile.store.name },
            ]}
          />
          <div className="grid gap-2">
            <Button variant="secondary" onClick={() => setChanging(true)}>
              Ganti password
            </Button>
            <Button variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => void signOut()}>
              Keluar
            </Button>
          </div>
        </div>
      )}
      {changing && session?.user.email && (
        <ChangePasswordForm
          email={session.user.email}
          onCancel={() => setChanging(false)}
          onDone={() => {
            setChanging(false)
            setDone(true)
          }}
        />
      )}
    </Modal>
  )
}

function ChangePasswordForm({ email, onCancel, onDone }: { email: string; onCancel: () => void; onDone: () => void }) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({ resolver: zodResolver(changePasswordSchema) })

  const onSubmit = handleSubmit(async ({ current, password }) => {
    setSubmitError(null)
    try {
      await changePassword(email, current, password)
      onDone()
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal mengganti password.')
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {/* Bantu password manager mengenali akun yang sedang diganti. */}
      <input type="email" autoComplete="username" value={email} readOnly hidden />
      {submitError && <Alert>{submitError}</Alert>}
      <PasswordField id="current-password" label="Password lama" autoComplete="current-password" error={errors.current?.message} {...register('current')} />
      <PasswordField
        id="new-password"
        label="Password baru"
        autoComplete="new-password"
        error={errors.password?.message}
        hint="Minimal 8 karakter."
        {...register('password')}
      />
      <PasswordField id="confirm-password" label="Ulangi password baru" autoComplete="new-password" error={errors.confirm?.message} {...register('confirm')} />
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Menyimpan…' : 'Simpan'}
        </Button>
      </div>
    </form>
  )
}
