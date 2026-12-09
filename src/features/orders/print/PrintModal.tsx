import { useMemo, useState } from 'react'
import type { OrderDetail, StoreSettings } from '../../../api/orders'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { Modal } from '../../../components/ui/Modal'
import { SegmentedTabs } from '../../../components/ui/SegmentedTabs'
import { encodeEscPos } from '../../../lib/escpos'
import {
  isAndroid,
  isBluetoothSupported,
  loadPrintMethod,
  PrinterError,
  printViaBluetooth,
  printViaRawBT,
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
  const bluetooth = isBluetoothSupported()
  const android = isAndroid()
  const preferRawBT = loadPrintMethod() === 'rawbt' || !bluetooth

  const lines = useMemo(
    () => (doc === 'tag' ? buildItemTags(detail, store) : buildThermalReceipt(detail, store, window.location.origin)),
    [doc, detail, store],
  )

  const close = () => {
    setStatus(null)
    onClose()
  }

  const printBluetooth = async () => {
    setPrinting(true)
    setStatus(null)
    try {
      const message = await printViaBluetooth(encodeEscPos(lines))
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
        <ThermalPreview lines={lines} />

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
