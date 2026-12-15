// Edge Function: hapus otomatis foto barang yang sudah Diambil / Batal > 14 hari,
// plus file yatim (di bucket tanpa catatan item_photos, umur > 1 hari).
// Aman dipanggil siapa saja & berkali-kali: hanya menghapus yang memang sudah lewat aturan.
// Dipanggil oleh aplikasi (maks. 1x sehari per perangkat) dan workflow keep-alive harian.
import { createClient } from 'npm:@supabase/supabase-js@2'

const BUCKET = 'item-photos'
const RETENTION_DAYS = 14

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { autoRefreshToken: false, persistSession: false },
})

async function removeFiles(paths: string[]) {
  if (paths.length === 0) return
  const { error } = await admin.storage.from(BUCKET).remove(paths)
  if (error) throw error
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  try {
    // 1. Foto yang sudah lewat masa simpan: hapus file dulu, baru catatannya.
    const { data: due, error: dueError } = await admin.rpc('photos_due_for_cleanup', { p_days: RETENTION_DAYS })
    if (dueError) throw dueError
    const rows = (due ?? []) as { id: string; storage_key: string }[]
    await removeFiles(rows.map((r) => r.storage_key))
    let deleted = 0
    if (rows.length > 0) {
      const { data, error } = await admin.rpc('delete_photo_records', { p_ids: rows.map((r) => r.id) })
      if (error) throw error
      deleted = data as number
    }

    // 2. File yatim.
    const { data: orphans, error: orphanError } = await admin.rpc('orphan_photo_objects')
    if (orphanError) throw orphanError
    const orphanPaths = ((orphans ?? []) as { name: string }[]).map((o) => o.name)
    await removeFiles(orphanPaths)

    return json(200, { message: `${deleted} foto kedaluwarsa & ${orphanPaths.length} file yatim dihapus.`, deleted, orphans: orphanPaths.length })
  } catch (err) {
    console.error(err)
    return json(500, { message: 'Gagal membersihkan foto.' })
  }
})
