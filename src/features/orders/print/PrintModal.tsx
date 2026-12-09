import { useMemo, useState } from 'react'
import type { OrderDetail, StoreSettings } from '../../../api/orders'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { Modal } from '../../../components/ui/Modal'
import { SegmentedTabs } from '../../../components/ui/SegmentedTabs'
import { encodeEscPos, PAPER_COLS, PAPER_LABEL, rulerTest, type PaperSize } from '../../../lib/escpos'
import {
  isAndroid,
  isBluetoothSupported,
  loadPaperSize,
  loadPrintMethod,
  PrinterError,
  printViaBluetooth,
  printViaRawBT,
  savePaperSize,
  savePrintMethod,
} from '../../../lib/printer'
import { buildItemTags, buildThermalReceipt } from './thermal'
import { ThermalPreview } from './ThermalPreview'

export type PrintDoc = 'nota' | 'tag'

interface Props {
  doc: PrintDoc | null
  detail: OrderDetail
  store: StoreSettings
  onDocChange: (doc: PrintDoc) => void
  onClose: () => void
}

export function PrintModal({ doc, detail, store, onDocChange, onClose }: Props) {
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null)
  const [printing, setPrinting] = useState(false)
  const [paper, setPaper] = useState<PaperSize>(loadPaperSize)
  const cols = PAPER_COLS[paper]
  const bluetooth = isBluetoothSupported()
  const android = isAndroid()
  const preferRawBT = loadPrintMethod() === 'rawbt' || !bluetooth

  const lines = useMemo(
    () => (doc === 'tag' ? buildItemTags(detail, store, cols) : buildThermalReceipt(detail, store, window.location.origin, cols)),
    [doc, detail, store, cols],
  )

  const close = () => {
    setStatus(null)
    onClose()
  }

  const printBluetooth = async (doc = lines) => {
    setPrinting(true)
    setStatus(null)
    try {
      const message = await printViaBluetooth(encodeEscPos(doc))
      savePrintMethod('bluetooth')
      setStatus({ ok: true, message })
    } catch (err) {
      setStatus({ ok: false, message: err instanceof PrinterError ? err.message : 'Gagal mencetak. Coba lagi.' })
    } finally {
      setPrinting(false)
    }
  }

  const printRawBT = () => {
    savePrintMethod('rawbt')
    printViaRawBT(encodeEscPos(lines))
  }

  const tagCount = detail.items.filter((i) => i.status !== 'cancelled').length

  return (
    <Modal open={doc !== null} title="Cetak" onClose={close}>
      <div className="space-y-3">
        <SegmentedTabs
          size="sm"
          options={[
            { value: 'nota', label: 'Nota pelanggan' },
            { value: 'tag', label: `Tag barang (${tagCount})` },
          ]}
          value={doc ?? 'nota'}
          onChange={(d) => {
            setStatus(null)
            onDocChange(d)
          }}
        />
        <ThermalPreview lines={lines} cols={cols} />
        <label className="flex items-center justify-between gap-3 text-sm">
          <span className="text-slate-600">Lebar kertas printer</span>
          <select
            value={paper}
            onChange={(e) => {
              const size = e.target.value as PaperSize
              setPaper(size)
              savePaperSize(size)
            }}
            className="rounded-lg border border-slate-300 bg-white px-2 py-1.5"
          >
            {(Object.keys(PAPER_LABEL) as PaperSize[]).map((size) => (
              <option key={size} value={size}>
                {PAPER_LABEL[size]}
              </option>
            ))}
          </select>
        </label>

        {status && (status.ok ? <p className="text-sm font-medium text-emerald-700">✓ {status.message}</p> : <Alert>{status.message}</Alert>)}

        <div className="grid gap-2">
          {bluetooth && (
            <Button variant={preferRawBT ? 'secondary' : 'primary'} disabled={printing} onClick={() => void printBluetooth()}>
              {printing ? 'Mengirim ke printer…' : 'Cetak via Bluetooth'}
            </Button>
          )}
          {android && (
            <Button variant={preferRawBT ? 'primary' : 'secondary'} onClick={printRawBT}>
              Cetak via aplikasi RawBT
            </Button>
          )}
        </div>
        {bluetooth && (
          <p className="text-xs text-slate-500">
            Hasil cetak tidak selebar kertas?{' '}
            <button type="button" disabled={printing} onClick={() => void printBluetooth(rulerTest())} className="font-medium text-brand underline">
              Cetak tes lebar
            </button>
            , lalu pilih jumlah karakter sesuai angka terakhir di baris pertama.
          </p>
        )}
        {!bluetooth && !android && (
          <p className="text-xs text-slate-500">
            Browser ini tidak bisa mengakses printer Bluetooth. Buka aplikasi ini di <b>Chrome Android</b> atau Chrome di laptop.
          </p>
        )}
        {android && (
          <p className="text-xs text-slate-500">
            Printer tidak muncul di daftar Bluetooth? Pakai <b>RawBT</b> (gratis di Play Store), sambungkan printer sekali di
            aplikasinya.
          </p>
        )}
      </div>
    </Modal>
  )
}
