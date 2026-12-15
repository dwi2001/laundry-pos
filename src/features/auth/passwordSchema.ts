import { z } from 'zod'
import { MIN_PASSWORD_LENGTH } from '../../api/auth'

/** Password baru + konfirmasi (dipakai di ganti password & reset password). */
export const newPasswordSchema = z
  .object({
    password: z.string().min(MIN_PASSWORD_LENGTH, `Minimal ${MIN_PASSWORD_LENGTH} karakter`),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Konfirmasi password tidak sama' })

export const changePasswordSchema = z
  .object({ current: z.string().min(1, 'Password lama wajib diisi') })
  .and(newPasswordSchema)
  .refine((v) => v.current !== v.password, { path: ['password'], message: 'Password baru harus berbeda dari password lama' })

export type NewPasswordValues = z.infer<typeof newPasswordSchema>
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>
