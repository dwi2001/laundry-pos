/** Ukuran foto hasil kompres: sisi terpanjang & batas atas (bucket menolak > 1 MB). */
export const MAX_PHOTO_SIDE = 1600
export const MAX_PHOTO_BYTES = 900 * 1024

/** Hitung ukuran baru dengan rasio tetap; tidak pernah memperbesar. */
export function fitWithin(width: number, height: number, maxSide = MAX_PHOTO_SIDE): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height))
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

/**
 * Kompres foto kamera di browser (±150–300 KB) sebelum upload, supaya kuota gratis 1 GB awet.
 * WebP bila didukung, selain itu JPEG. Orientasi EXIF ikut diterapkan (createImageBitmap).
 */
export async function compressPhoto(file: File): Promise<{ blob: Blob; ext: 'webp' | 'jpg' }> {
  if (!file.type.startsWith('image/')) throw new Error('File harus berupa gambar.')
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
    throw new Error('Foto tidak bisa dibaca. Coba ambil ulang.')
  })
  const { width, height } = fitWithin(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  for (const quality of [0.72, 0.55, 0.4]) {
    const webp = await toBlob(canvas, 'image/webp', quality)
    // Browser tanpa encoder WebP (mis. Safari lama) mengembalikan PNG → pakai JPEG.
    const blob = webp?.type === 'image/webp' ? webp : await toBlob(canvas, 'image/jpeg', quality)
    if (blob && blob.size <= MAX_PHOTO_BYTES) return { blob, ext: blob.type === 'image/webp' ? 'webp' : 'jpg' }
  }
  throw new Error('Foto terlalu besar setelah dikompres.')
}
