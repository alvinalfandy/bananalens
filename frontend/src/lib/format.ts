/** Desimal koma gaya Indonesia. */
export const nf = (v: number, d = 2) => v.toFixed(d).replace('.', ',')

/**
 * Persentase dari pecahan 0..1. Nilai di bawah 1 tidak pernah dibulatkan menjadi "100,00%":
 * pembulatan ke atas ditahan di 99,99% agar tidak menyesatkan.
 */
export function pct(v: number, d = 2): string {
  let s = (v * 100).toFixed(d)
  if (v < 1 && parseFloat(s) >= 100) s = (100 - Math.pow(10, -d)).toFixed(d)
  return `${s.replace('.', ',')}%`
}

export const fmtBytes = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)
