// Integration test ke Supabase LOKAL. Jalankan: pnpm test:integration
// Butuh pnpm db:start + seed, dan Edge Function: pnpm exec supabase functions serve
import { afterAll, describe, expect, it } from 'vitest'
import { signInWithPassword, signOut } from '../../api/auth'
import { searchCustomers } from '../../api/customers'
import { createOrder, getOrderDetail } from '../../api/orders'
import { deleteItemPhoto, listItemPhotos, uploadPhotoBlob } from '../../api/photos'
import { listServices } from '../../api/services'
import { getSupabase } from '../../lib/supabase'

const run = import.meta.env.RUN_INTEGRATION === '1'
// JPEG 1×1 piksel yang valid
const JPEG = Uint8Array.from(atob(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
), (c) => c.charCodeAt(0))

describe.skipIf(!run)('foto barang (Supabase lokal + Storage)', () => {
  afterAll(() => signOut())

  it('teknisi upload foto, kasir melihat tapi tidak bisa menghapus, pengunggah membatalkan; cleanup bisa dipanggil tanpa login', async () => {
    await signInWithPassword('kasir@laundry.local', 'password123')
    const [services, [customer]] = await Promise.all([listServices(), searchCustomers('Budi')])
    const { data: order } = await createOrder({
      customerId: customer.id, isExpress: false, discount: 0, notes: null, payment: null,
      items: [{ item_type: 'Sneakers', brand: '', color: '', size: '', initial_condition: '', condition_agreed: true,
                services: [{ service_id: services[0].id }] }],
    })
    const [item] = (await getOrderDetail(order.id)).items

    await signOut()
    await signInWithPassword('teknisi@laundry.local', 'password123')
    const { message } = await uploadPhotoBlob(item, 'after', new Blob([JPEG], { type: 'image/jpeg' }), 'jpg')
    expect(message).toBe(`Foto sesudah barang ${item.tag_code} tersimpan.`)
    // Teknisi tidak bisa menulis ke folder toko/barang lain.
    const { error } = await getSupabase().storage.from('item-photos').upload(`${item.store_id}/bukan-barang/x.jpg`, new Blob([JPEG], { type: 'image/jpeg' }))
    expect(error).not.toBeNull()

    await signOut()
    await signInWithPassword('kasir@laundry.local', 'password123')
    const [photo] = await listItemPhotos([item.id])
    expect(photo).toMatchObject({ kind: 'after', created_by_profile: { full_name: 'Teknisi' } })
    const img = await fetch(photo.url!)
    expect(img.ok).toBe(true)
    expect(img.headers.get('content-type')).toBe('image/jpeg')

    // Foto = bukti: kasir tidak bisa menghapus foto teknisi, baik lewat RPC maupun langsung di Storage.
    await expect(deleteItemPhoto(photo)).rejects.toThrow('Foto sudah terkunci sebagai bukti kondisi barang.')
    const { data: removed } = await getSupabase().storage.from('item-photos').remove([photo.storage_key])
    expect(removed).toEqual([])
    expect(await listItemPhotos([item.id])).toHaveLength(1)

    // Pengunggah membatalkan fotonya sendiri (masih dalam 10 menit).
    await signOut()
    await signInWithPassword('teknisi@laundry.local', 'password123')
    expect((await deleteItemPhoto(photo)).message).toBe('Foto dibatalkan.')
    expect(await listItemPhotos([item.id])).toEqual([])

    const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/cleanup-photos`, { method: 'POST' })
    expect(res.status).toBe(200)
  }, 30_000)
})
