import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { canUndoPhoto, deleteItemPhoto, PHOTO_RETENTION_DAYS, PHOTO_UNDO_MINUTES, uploadItemPhoto, type ItemPhoto, type PhotoKind } from '../../api/photos'
import { formatDateTime } from '../../lib/format'
import { Button } from '../ui/Button'
import { FieldError } from '../ui/Field'
import { Modal } from '../ui/Modal'
import { PhotoSourcePicker } from './PhotoSourcePicker'

const KIND_LABEL: Record<PhotoKind, string> = { before: 'Sebelum', after: 'Sesudah', damage: 'Kerusakan' }
const KIND_TONE: Record<PhotoKind, string> = {
  before: 'bg-slate-900/70',
  after: 'bg-emerald-600/85',
  damage: 'bg-red-600/85',
}

interface Props {
  item: { id: string; store_id: string; tag_code: string }
  photos: ItemPhoto[]
  /** Jenis yang ditawarkan tombol tambah (teknisi: sesudah; kasir: sebelum & sesudah). */
  kinds?: PhotoKind[]
  /** User yang sedang login: hanya pengunggah yang bisa membatalkan fotonya (≤ 10 menit). */
  userId: string | undefined
  /** Dipanggil setelah upload / hapus berhasil (untuk refetch daftar foto). */
  onChanged: () => void
}

/** Galeri foto satu barang + tombol ambil foto (kamera HP) + penampil besar. */
export function ItemPhotos({ item, photos, kinds = ['before', 'after'], userId, onChanged }: Props) {
  const [kind, setKind] = useState<PhotoKind>(kinds[0])
  /** Jenis foto yang sedang dipilih sumbernya (kamera / galeri). */
  const [choosing, setChoosing] = useState<PhotoKind | null>(null)
  const [viewing, setViewing] = useState<ItemPhoto | null>(null)

  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      for (const file of files) await uploadItemPhoto(item, kind, file)
    },
    onSettled: onChanged,
  })
  const remove = useMutation({
    mutationFn: deleteItemPhoto,
    onSuccess: () => {
      setViewing(null)
      onChanged()
    },
  })

  return (
    <div>
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-0.5">
        {photos.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setViewing(p)}
            className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-200 transition active:scale-95"
            aria-label={`Foto ${KIND_LABEL[p.kind].toLowerCase()} ${item.tag_code}`}
          >
            {p.url && <img src={p.url} alt="" loading="lazy" className="size-full object-cover" />}
            <span className={`absolute inset-x-1 bottom-1 rounded-md px-1 py-0.5 text-center text-[10px] font-medium text-white ${KIND_TONE[p.kind]}`}>
              {KIND_LABEL[p.kind]}
            </span>
          </button>
        ))}
        {kinds.map((k) => (
          <button
            key={k}
            type="button"
            disabled={upload.isPending}
            onClick={() => {
              setKind(k)
              upload.reset()
              setChoosing(k)
            }}
            className="grid size-20 shrink-0 place-items-center rounded-xl border-2 border-dashed border-slate-200 bg-white text-center text-xs font-medium text-slate-500 transition hover:border-brand/40 hover:text-brand active:scale-95 disabled:opacity-50"
          >
            <span>
              <span aria-hidden className="block text-xl leading-none">
                {upload.isPending && kind === k ? '…' : '+'}
              </span>
              {KIND_LABEL[k]}
            </span>
          </button>
        ))}
      </div>
      <PhotoSourcePicker
        open={choosing !== null}
        title={`Tambah foto ${KIND_LABEL[kind].toLowerCase()}`}
        onClose={() => setChoosing(null)}
        onFiles={(files) => upload.mutate(files)}
      />
      {upload.isPending && <p className="mt-1 text-xs text-slate-500">Mengupload foto…</p>}
      <FieldError message={upload.error?.message} />

      <Modal open={viewing !== null} title={viewing ? `${KIND_LABEL[viewing.kind]} · ${item.tag_code}` : ''} onClose={() => setViewing(null)}>
        {viewing && (
          <div className="space-y-3">
            {viewing.url && <img src={viewing.url} alt="" className="max-h-[60dvh] w-full rounded-2xl bg-slate-100 object-contain" />}
            <p className="text-xs text-slate-500">
              {formatDateTime(viewing.created_at)}
              {viewing.created_by_profile ? ` · oleh ${viewing.created_by_profile.full_name}` : ''} · dihapus otomatis{' '}
              {PHOTO_RETENTION_DAYS} hari setelah barang diambil
            </p>
            <p className="text-xs text-slate-500">
              {canUndoPhoto(viewing, userId)
                ? `Salah foto? Bisa dibatalkan dalam ${PHOTO_UNDO_MINUTES} menit setelah diambil.`
                : '🔒 Terkunci sebagai bukti kondisi barang.'}
            </p>
            <FieldError message={remove.error?.message} />
            <div className="flex gap-2">
              {viewing.url && <ShareButton url={viewing.url} name={`${item.tag_code}-${viewing.kind}`} />}
              {canUndoPhoto(viewing, userId) && (
                <Button
                  variant="ghost"
                  className="text-red-600 hover:bg-red-50"
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(viewing)}
                >
                  {remove.isPending ? 'Membatalkan…' : 'Batalkan foto'}
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

/** Bagikan file foto (mis. ke WhatsApp pelanggan) lewat menu share HP; fallback: buka di tab baru. */
function ShareButton({ url, name }: { url: string; name: string }) {
  const [busy, setBusy] = useState(false)
  const share = async () => {
    setBusy(true)
    try {
      const blob = await (await fetch(url)).blob()
      const file = new File([blob], `${name}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`, { type: blob.type })
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] })
      else window.open(url, '_blank', 'noopener')
    } catch {
      // dibatalkan pengguna
    } finally {
      setBusy(false)
    }
  }
  return (
    <Button className="flex-1" disabled={busy} onClick={() => void share()}>
      Bagikan (WA)
    </Button>
  )
}
