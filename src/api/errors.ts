interface DbError {
  code?: string
  message: string
}

/**
 * Pesan error ditulis di backend (RPC) dan ditampilkan apa adanya.
 * Hanya kasus tanpa respons dari backend yang ditangani di sini: koneksi putus & sesi habis.
 */
export function toAppError(error: DbError): Error {
  if (/failed to fetch|network|load failed/i.test(error.message)) {
    return new Error('Tidak bisa terhubung ke server. Cek koneksi internet.')
  }
  if (error.code === 'PGRST301' || error.code === 'PGRST303') {
    return new Error('Sesi habis. Silakan login ulang.')
  }
  return new Error(error.message)
}
