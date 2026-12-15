import { expect, it } from 'vitest'
import { renderTemplate } from './template'

it('mengganti placeholder & menyembunyikan baris yang nilainya kosong', () => {
  const tpl = 'Halo {pelanggan},\nDiskon: {diskon}\n\n\n\nTotal: {total}\n{tidak_dikenal}'
  expect(renderTemplate(tpl, { pelanggan: 'Budi', diskon: '', total: 'Rp 10.000' })).toBe(
    'Halo Budi,\n\nTotal: Rp 10.000\n{tidak_dikenal}',
  )
})

it('nilai multi-baris tetap utuh', () => {
  expect(renderTemplate('Barang:\n{daftar}', { daftar: 'A. Sepatu\nB. Tas' })).toBe('Barang:\nA. Sepatu\nB. Tas')
})
