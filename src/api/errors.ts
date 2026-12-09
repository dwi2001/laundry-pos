interface DbError {
  code?: string
  message: string
  details?: string | null
}

/** Ubah error Postgres/PostgREST jadi pesan yang bisa dibaca kasir. */
export function toAppError(error: DbError, context?: { duplicate?: string }): Error {
  switch (error.code) {
    case '23505':
      return new Error(context?.duplicate ?? 'Data yang sama sudah ada.')
    case '23514':
      return new Error('Data tidak valid. Periksa kembali isian.')
    case '23503':
      return new Error('Data masih dipakai di transaksi lain, tidak bisa diubah/dihapus.')
    case '42501':
      return new Error('Anda tidak punya akses untuk aksi ini.')
    case 'PGRST301':
    case 'PGRST303':
      return new Error('Sesi habis. Silakan login ulang.')
    default:
      if (/failed to fetch|network/i.test(error.message)) {
        return new Error('Tidak bisa terhubung ke server. Cek koneksi internet.')
      }
      return new Error(error.message)
  }
}
