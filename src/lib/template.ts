/**
 * Isi template pesan: {nama} diganti nilainya.
 * Baris yang memuat placeholder bernilai kosong disembunyikan (mis. "Diskon: {diskon}" saat tanpa diskon),
 * baris kosong berlebih dirapikan. Placeholder yang tidak dikenal dibiarkan apa adanya.
 */
export function renderTemplate(template: string, vars: Record<string, string>): string {
  const lines: string[] = []
  for (const line of template.replace(/\r\n/g, '\n').split('\n')) {
    let hasEmpty = false
    const out = line.replace(/\{([a-z_]+)\}/g, (match, key: string) => {
      if (!(key in vars)) return match
      if (vars[key].trim() === '') hasEmpty = true
      return vars[key]
    })
    if (!hasEmpty) lines.push(out.trimEnd())
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}
