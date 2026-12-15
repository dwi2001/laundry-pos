import { useState } from 'react'
import { PhotoSourcePicker } from '../../components/photo/PhotoSourcePicker'
import { FieldError } from '../../components/ui/Field'
import { compressPhoto } from '../../lib/image'
import type { DraftPhoto } from './orderDraft'

/** Maks. foto per barang (sama dengan batas di RPC add_item_photo). */
const MAX_PHOTOS = 12

/** Foto kondisi awal di form order: dikompres & disimpan di HP dulu, diupload setelah order tersimpan. */
export function DraftPhotos({ photos, onChange }: { photos: DraftPhoto[]; onChange: (photos: DraftPhoto[]) => void }) {
  const [choosing, setChoosing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const addFiles = async (files: File[]) => {
    setBusy(true)
    setError(null)
    const added: DraftPhoto[] = []
    try {
      for (const file of files.slice(0, MAX_PHOTOS - photos.length)) {
        const { blob, ext } = await compressPhoto(file)
        added.push({ key: crypto.randomUUID(), blob, ext, url: URL.createObjectURL(blob) })
      }
      if (files.length > MAX_PHOTOS - photos.length) setError(`Maksimal ${MAX_PHOTOS} foto per barang.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Foto tidak bisa diproses.')
    } finally {
      onChange([...photos, ...added])
      setBusy(false)
    }
  }

  const remove = (photo: DraftPhoto) => {
    URL.revokeObjectURL(photo.url)
    onChange(photos.filter((p) => p.key !== photo.key))
  }

  return (
    <div className="mt-3">
      <p className="mb-1.5 text-sm font-medium text-slate-700">Foto sebelum</p>
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-0.5">
        {photos.map((p) => (
          <div key={p.key} className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-200">
            <img src={p.url} alt="" className="size-full object-cover" />
            <button
              type="button"
              onClick={() => remove(p)}
              aria-label="Hapus foto"
              className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-slate-900/70 text-xs text-white"
            >
              ✕
            </button>
          </div>
        ))}
        {photos.length < MAX_PHOTOS && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setChoosing(true)}
            className="grid size-20 shrink-0 place-items-center rounded-xl border-2 border-dashed border-slate-200 bg-white text-center text-xs font-medium text-slate-500 transition hover:border-brand/40 hover:text-brand active:scale-95 disabled:opacity-50"
          >
            <span>
              <span aria-hidden className="block text-xl leading-none">
                {busy ? '…' : '📷'}
              </span>
              {busy ? 'Memproses' : 'Tambah'}
            </span>
          </button>
        )}
      </div>
      <FieldError message={error ?? undefined} />
      <PhotoSourcePicker
        open={choosing}
        title="Tambah foto sebelum"
        onClose={() => setChoosing(false)}
        onFiles={(files) => void addFiles(files)}
      />
    </div>
  )
}
