import { expect, it } from 'vitest'
import { canUndoPhoto } from './photos'

it('canUndoPhoto: hanya pengunggah, < 10 menit', () => {
  const now = Date.parse('2026-12-16T10:00:00Z')
  const photo = { created_by: 'u1', created_at: '2026-12-16T09:55:00Z' }
  expect(canUndoPhoto(photo, 'u1', now)).toBe(true)
  expect(canUndoPhoto(photo, 'u2', now)).toBe(false)
  expect(canUndoPhoto(photo, undefined, now)).toBe(false)
  expect(canUndoPhoto({ ...photo, created_at: '2026-12-16T09:49:00Z' }, 'u1', now)).toBe(false)
})
