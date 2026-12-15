import { useCallback, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { importCustomers, importOrders, importServices, type CustomerRow, type ImportOrder, type ServiceRow } from '../../api/imports'
import type { RpcResult } from '../../api/rpc'
import { ChipTabs } from '../../components/ui/ChipTabs'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Toast } from '../../components/ui/Toast'
import { formatRupiah } from '../../lib/format'
import { parseCustomers, parseOrders, parseServices, type Parsed, type RowError } from './importers'

type Kind = 'customers' | 'services' | 'orders'

const KINDS: { value: Kind; label: string; sheets: string[]; hint: string }[] = [
  { value: 'services', label: '1. Layanan', sheets: ['Layanan'], hint: 'Kode yang sudah ada akan diperbarui (nama, harga, estimasi, aktif).' },
  { value: 'customers', label: '2. Pelanggan', sheets: ['Pelanggan'], hint: 'No. WA yang sudah terdaftar dilewati, tidak ditimpa.' },
  {
    value: 'orders',
    label: '3. Order aktif',
    sheets: ['Nota', 'Item'],
    hint:
      'Hanya nota yang masih punya barang belum Diambil/Batal. No. nota & tag lama tetap dipakai; nota yang sudah ada dilewati. ' +
      'Pelanggan baru dibuat otomatis. Uang yang sudah dibayar dicatat sebagai pembayaran Tunai di Tgl Masuk.',
  },
]

type AnyParsed = Parsed<CustomerRow> | Parsed<ServiceRow> | Parsed<ImportOrder>

export function ImportTab() {
  const [kind, setKind] = useState<Kind>('services')
  const [files, setFiles] = useState<Record<string, string>>({})
  const [toast, setToast] = useState<{ tone: 'success' | 'error'; message: string } | null>(null)
  const clearToast = useCallback(() => setToast(null), [])
  const queryClient = useQueryClient()
  const config = KINDS.find((k) => k.value === kind)!

  let parsed: AnyParsed | null = null
  let parseError: string | null = null
  if (config.sheets.every((s) => files[s] !== undefined)) {
    try {
      parsed =
        kind === 'customers'
          ? parseCustomers(files.Pelanggan)
          : kind === 'services'
            ? parseServices(files.Layanan)
            : parseOrders(files.Nota, files.Item)
    } catch (err) {
      parseError = err instanceof Error ? err.message : 'File tidak bisa dibaca.'
    }
  }
  // Order: barang yang error bisa membuat total salah → wajib bersih dulu. Pelanggan/layanan: baris error dilewati.
  const blocked = kind === 'orders' && (parsed?.errors.length ?? 0) > 0

  const run = useMutation({
    mutationFn: async (): Promise<RpcResult<unknown>> => {
      if (!parsed) throw new Error('Pilih file dulu.')
      if (kind === 'customers') return importCustomers(parsed.rows as CustomerRow[])
      if (kind === 'services') return importServices(parsed.rows as ServiceRow[])
      return importOrders(parsed.rows as ImportOrder[])
    },
    onSuccess: (result) => {
      setToast({ tone: 'success', message: result.message })
      setFiles({})
      for (const key of ['customers', 'services', 'orders', 'queue', 'dashboard']) void queryClient.invalidateQueries({ queryKey: [key] })
    },
    onError: (err) => setToast({ tone: 'error', message: `Import gagal, tidak ada data yang tersimpan: ${err.message}` }),
  })

  const readFile = async (sheet: string, file: File | undefined) => {
    run.reset()
    if (!file) return
    const text = await file.text()
    setFiles((f) => ({ ...f, [sheet]: text }))
  }

  return (
    <div className="space-y-3">
      <Alert tone="info">
        Pindahkan data dari spreadsheet lama. Di Excel: buka sheet → <b>File → Save As → CSV</b>. Di Google Sheets:{' '}
        <b>File → Download → CSV</b> (per sheet). Urutkan: Layanan, Pelanggan, lalu Order aktif.
      </Alert>

      <ChipTabs
        options={KINDS.map((k) => ({ value: k.value, label: k.label }))}
        value={kind}
        onChange={(k) => {
          setKind(k)
          setFiles({})
          run.reset()
        }}
      />

      <Card as="section" className="space-y-3">
        <p className="text-sm text-slate-600">{config.hint}</p>
        <div className={`grid gap-2 ${config.sheets.length > 1 ? 'sm:grid-cols-2' : ''}`}>
          {config.sheets.map((sheet) => (
            <label
              key={`${kind}-${sheet}`}
              className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-slate-200 px-3 py-3 text-sm transition hover:border-brand/40"
            >
              <span aria-hidden className="text-xl">
                {files[sheet] ? '✅' : '📄'}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">CSV sheet {sheet}</span>
                <span className="block text-xs text-slate-500">{files[sheet] ? 'Terpilih, ketuk untuk ganti' : 'Ketuk untuk pilih file'}</span>
              </span>
              <input
                type="file"
                accept=".csv,text/csv,text/plain"
                className="sr-only"
                onChange={(e) => void readFile(sheet, e.target.files?.[0])}
              />
            </label>
          ))}
        </div>

        {parseError && <Alert>{parseError}</Alert>}
        {parsed && <Preview kind={kind} parsed={parsed} />}
        {blocked && <Alert>Perbaiki baris yang error di spreadsheet, export ulang, lalu pilih file lagi.</Alert>}
        {parsed && parsed.rows.length > 0 && !blocked && (
          <Button className="w-full" disabled={run.isPending} onClick={() => run.mutate()}>
            {run.isPending ? 'Mengimport…' : `Import ${parsed.rows.length} ${kind === 'orders' ? 'nota' : 'data'}`}
          </Button>
        )}
        {run.isSuccess && <Alert tone="info">✓ {run.data.message}</Alert>}
        {run.error && <Alert>{run.error.message}</Alert>}
      </Card>
      <Toast message={toast?.message ?? null} tone={toast?.tone} onDone={clearToast} />
    </div>
  )
}

function Preview({ kind, parsed }: { kind: Kind; parsed: AnyParsed }) {
  const { rows, errors, skipped } = parsed
  return (
    <div className="space-y-2 text-sm">
      <div className="flex flex-wrap gap-2">
        <Stat tone="bg-emerald-50 text-emerald-800" label="Siap diimport" value={rows.length} />
        {skipped > 0 && <Stat tone="bg-slate-100 text-slate-700" label={kind === 'orders' ? 'Nota selesai (dilewati)' : 'Duplikat (dilewati)'} value={skipped} />}
        {errors.length > 0 && <Stat tone="bg-red-50 text-red-700" label="Baris error" value={errors.length} />}
      </div>
      {errors.length > 0 && <ErrorList errors={errors} />}
      {rows.length > 0 && (
        <div className="no-scrollbar overflow-x-auto rounded-xl ring-1 ring-slate-200">
          <table className="w-full text-left text-xs">
            <tbody className="divide-y divide-slate-100">
              {rows.slice(0, 5).map((row, i) => (
                <tr key={i}>
                  {summarize(kind, row as Row).map((cell, j) => (
                    <td key={j} className="px-3 py-2 whitespace-nowrap">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > 5 && <p className="px-3 py-2 text-xs text-slate-500">…dan {rows.length - 5} lainnya</p>}
        </div>
      )}
    </div>
  )
}

type Row = CustomerRow | ServiceRow | ImportOrder

function summarize(kind: Kind, row: Row): string[] {
  if (kind === 'customers') {
    const c = row as CustomerRow
    return [c.name, c.phone, c.address]
  }
  if (kind === 'services') {
    const s = row as ServiceRow
    return [s.code, s.name, formatRupiah(s.price), `${s.estimated_days} hari`, s.is_active ? 'Aktif' : 'Nonaktif']
  }
  const o = row as ImportOrder
  return [o.order_number, o.customer.name, `${o.items.length} barang`, o.paid ? `Dibayar ${formatRupiah(o.paid)}` : 'Belum bayar']
}

function Stat({ tone, label, value }: { tone: string; label: string; value: number }) {
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-medium ${tone}`}>
      {label}: {value}
    </span>
  )
}

function ErrorList({ errors }: { errors: RowError[] }) {
  return (
    <ul className="max-h-48 space-y-1 overflow-y-auto rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
      {errors.slice(0, 100).map((e, i) => (
        <li key={i}>
          {e.file ? `${e.file} ` : ''}baris {e.line}: {e.message}
        </li>
      ))}
      {errors.length > 100 && <li>…dan {errors.length - 100} error lainnya</li>}
    </ul>
  )
}
