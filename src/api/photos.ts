import { getSupabase } from '../lib/supabase'
import type { Enums, Tables } from '../lib/database.types'
import { compressPhoto } from '../lib/image'
import { toAppError } from './errors'
import { callRpc, type RpcResult } from './rpc'

export const PHOTO_BUCKET = 'item-photos'
/** Foto dihapus otomatis sekian hari setelah barang Diambil / Batal (lihat Edge Function cleanup-photos). */
export const PHOTO_RETENTION_DAYS = 14

export type PhotoKind = Enums<'photo_kind'>
export type ItemPhoto = Tables<'item_photos'> & {
  /** URL sementara (1 jam) karena bucket privat. */
  url: string | null
  created_by_profile: Pick<Tables<'profiles'>, 'full_name'> | null
}

/** Foto untuk beberapa barang sekaligus (mis. satu nota), lengkap dengan URL sementara. */
export async function listItemPhotos(itemIds: string[]): Promise<ItemPhoto[]> {
  if (itemIds.length === 0) return []
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('item_photos')
    .select('*, created_by_profile:profiles!item_photos_created_by_fkey(full_name)')
    .in('order_item_id', itemIds)
    .order('created_at')
  if (error) throw toAppError(error)
  if (data.length === 0) return []

  const { data: signed, error: signError } = await supabase.storage
    .from(PHOTO_BUCKET)
    .createSignedUrls(data.map((p) => p.storage_key), 60 * 60)
  if (signError) throw toAppError(signError)
  const urlByKey = new Map(signed.map((s) => [s.path, s.signedUrl]))
  return data.map((p) => ({ ...p, url: urlByKey.get(p.storage_key) ?? null }))
}

/** Kompres → upload ke Storage → catat lewat RPC. Kalau pencatatan gagal, file yang sudah terupload dihapus lagi. */
export async function uploadItemPhoto(
  item: { id: string; store_id: string },
  kind: PhotoKind,
  file: File,
): Promise<RpcResult<Tables<'item_photos'>>> {
  const { blob, ext } = await compressPhoto(file)
  return uploadPhotoBlob(item, kind, blob, ext)
}

/** Upload file yang sudah dikompres lalu catat; dipisah dari kompresi agar bisa dites tanpa browser. */
export async function uploadPhotoBlob(
  item: { id: string; store_id: string },
  kind: PhotoKind,
  blob: Blob,
  ext: 'webp' | 'jpg',
): Promise<RpcResult<Tables<'item_photos'>>> {
  const path = `${item.store_id}/${item.id}/${crypto.randomUUID()}.${ext}`
  const storage = getSupabase().storage.from(PHOTO_BUCKET)
  const { error } = await storage.upload(path, blob, { contentType: blob.type, upsert: false })
  if (error) throw new Error(/exceeded|too large|size/i.test(error.message) ? 'Foto terlalu besar.' : 'Gagal mengupload foto. Cek koneksi lalu coba lagi.')
  try {
    return await callRpc<Tables<'item_photos'>, 'add_item_photo'>('add_item_photo', {
      p_item_id: item.id,
      p_kind: kind,
      p_storage_key: path,
    })
  } catch (err) {
    await storage.remove([path])
    throw err
  }
}

/** Foto = bukti kondisi: hanya pengunggahnya yang bisa membatalkan, dalam sekian menit setelah upload. */
export const PHOTO_UNDO_MINUTES = 10

export function canUndoPhoto(photo: Pick<ItemPhoto, 'created_by' | 'created_at'>, userId: string | undefined, now = Date.now()): boolean {
  return !!userId && photo.created_by === userId && now - new Date(photo.created_at).getTime() < PHOTO_UNDO_MINUTES * 60_000
}

/**
 * Batalkan foto lewat RPC (backend mengecek aturan yang sama). File di Storage tidak dihapus dari sini
 * (izin hapus langsung ditutup); file tanpa catatan dibersihkan cleanup-photos dalam ±1 jam.
 */
export function deleteItemPhoto(photo: Pick<ItemPhoto, 'id'>): Promise<RpcResult<Tables<'item_photos'>>> {
  return callRpc<Tables<'item_photos'>, 'delete_item_photo'>('delete_item_photo', { p_id: photo.id })
}

const CLEANUP_KEY = 'photo-cleanup-day'

/** Jalankan pembersihan foto kedaluwarsa maks. 1x sehari per perangkat (tanpa menunggu, error diabaikan). */
export function runDailyPhotoCleanup(today: string): void {
  if (localStorage.getItem(CLEANUP_KEY) === today) return
  localStorage.setItem(CLEANUP_KEY, today)
  void getSupabase().functions.invoke('cleanup-photos', { body: {} }).catch(() => undefined)
}
