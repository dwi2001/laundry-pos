import { describe, expect, it } from 'vitest'
import type { StatusLog } from '../../api/orders'
import { changedBy } from './history'

const log = (full_name: string, role: 'owner' | 'cashier' | 'technician') => ({ changed_by_profile: { full_name, role } }) as StatusLog

describe('changedBy', () => {
  it('nama + peran', () => expect(changedBy(log('Sari', 'cashier'))).toBe('Sari (Kasir)'))
  it('nama sama dengan peran tidak diulang', () => expect(changedBy(log('Kasir', 'cashier'))).toBe('Kasir'))
  it('akun sudah dihapus', () => expect(changedBy({ changed_by_profile: null } as StatusLog)).toBe('-'))
})
