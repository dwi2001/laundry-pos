import type { PaperSize } from './escpos'

// Kirim byte ESC/POS ke printer thermal: Web Bluetooth (Chrome Android/desktop, printer BLE)
// atau aplikasi RawBT di Android (untuk printer Bluetooth klasik yang tidak didukung browser).

/** Service BLE yang umum dipakai printer thermal 58mm murah. */
const PRINTER_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
]
const CHUNK = 100

export type PrintMethod = 'bluetooth' | 'rawbt'

export class PrinterError extends Error {}

export const isBluetoothSupported = (): boolean => typeof navigator !== 'undefined' && 'bluetooth' in navigator
export const isAndroid = (): boolean => /android/i.test(navigator.userAgent)

let device: BluetoothDevice | null = null
let writer: BluetoothRemoteGATTCharacteristic | null = null

async function findWriter(gatt: BluetoothRemoteGATTServer): Promise<BluetoothRemoteGATTCharacteristic | null> {
  for (const service of await gatt.getPrimaryServices()) {
    for (const ch of await service.getCharacteristics()) {
      if (ch.properties.write || ch.properties.writeWithoutResponse) return ch
    }
  }
  return null
}

/** Pilih printer (sekali per sesi; berikutnya langsung tersambung ulang). Harus dipanggil dari klik. */
async function connect(): Promise<BluetoothRemoteGATTCharacteristic> {
  if (writer && device?.gatt?.connected) return writer
  if (!device) {
    try {
      device = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: PRINTER_SERVICES })
    } catch (err) {
      if (err instanceof DOMException && err.name === 'NotFoundError') throw new PrinterError('Pemilihan printer dibatalkan.')
      throw new PrinterError('Bluetooth tidak bisa dipakai. Pastikan Bluetooth & lokasi HP menyala.')
    }
    device.addEventListener('gattserverdisconnected', () => (writer = null))
  }
  try {
    const gatt = await device.gatt!.connect()
    writer = await findWriter(gatt)
  } catch {
    device = null
    throw new PrinterError('Gagal tersambung ke printer. Nyalakan printer lalu coba lagi.')
  }
  if (!writer) {
    device = null
    throw new PrinterError('Printer ini tidak bisa dipakai lewat browser. Coba cetak via RawBT.')
  }
  return writer
}

export async function printViaBluetooth(bytes: Uint8Array): Promise<string> {
  const ch = await connect()
  try {
    for (let i = 0; i < bytes.length; i += CHUNK) {
      const part = bytes.slice(i, i + CHUNK)
      if (ch.properties.writeWithoutResponse) await ch.writeValueWithoutResponse(part)
      else await ch.writeValueWithResponse(part)
    }
  } catch {
    writer = null
    throw new PrinterError('Pengiriman ke printer terputus. Coba lagi.')
  }
  return `Terkirim ke printer ${device?.name ?? ''}`.trim() + '.'
}

export function forgetPrinter(): void {
  device?.gatt?.disconnect()
  device = null
  writer = null
}

/** Buka aplikasi RawBT (Android) dengan data cetak; kalau belum terpasang, Android membuka Play Store. */
export function printViaRawBT(bytes: Uint8Array): void {
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  window.location.href = `intent:base64,${btoa(binary)}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`
}

const METHOD_KEY = 'print-method'
export const loadPrintMethod = (): PrintMethod | null => localStorage.getItem(METHOD_KEY) as PrintMethod | null
export const savePrintMethod = (m: PrintMethod) => localStorage.setItem(METHOD_KEY, m)

/** Lebar kertas disimpan per perangkat (tiap HP bisa tersambung ke printer berbeda). */
const PAPER_KEY = 'print-paper'
export const loadPaperSize = (): PaperSize => {
  const saved = localStorage.getItem(PAPER_KEY)
  return saved === '80' || saved === '80-42' ? saved : '58'
}
export const savePaperSize = (size: PaperSize) => localStorage.setItem(PAPER_KEY, size)
