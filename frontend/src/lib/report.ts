import type { GradcamResponse, PredictResponse } from './api'
import { CLASS_META, CLASS_ORDER } from './classes'
import { pct } from './format'

function load(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const i = new Image()
    i.onload = () => res(i)
    i.onerror = rej
    i.src = src
  })
}

/** Render laporan PNG di browser dari hasil nyata backend. */
export async function renderReport(imageUrl: string, r: PredictResponse, g: GradcamResponse | null): Promise<Blob> {
  await document.fonts?.ready
  const W = 1200
  const pad = 56
  const img = await load(imageUrl)
  const heat = g ? await load(`data:image/png;base64,${g.heatmap_png_base64}`) : null
  const panels = heat ? 2 : 1
  const gap = 24
  const pw = (W - pad * 2 - gap * (panels - 1)) / panels
  const ph = Math.min(pw * (img.height / img.width), 520)
  const pwEff = ph * (img.width / img.height)
  const H = 150 + ph + 60 + CLASS_ORDER.length * 44 + 150
  const c = document.createElement('canvas')
  c.width = W * 2
  c.height = H * 2
  const x = c.getContext('2d')!
  x.scale(2, 2)
  x.fillStyle = '#F0F3E7'
  x.fillRect(0, 0, W, H)
  x.fillStyle = '#102A1D'
  x.fillRect(0, 0, W, 8)

  x.fillStyle = '#182019'
  x.font = '700 34px "Bricolage Grotesque Variable", sans-serif'
  x.fillText('BananaLens', pad, 66)
  x.font = '400 15px "Geist Mono Variable", monospace'
  x.fillStyle = '#4A5A4D'
  x.fillText(`Laporan analisis  ·  ${new Date().toLocaleString('id-ID')}`, pad, 94)

  let y = 124
  const drawFit = (im: HTMLImageElement, ox: number, label: string, overlay?: HTMLImageElement | null) => {
    x.drawImage(im, ox, y, pwEff, ph)
    if (overlay) {
      x.globalAlpha = 0.65
      x.drawImage(overlay, ox, y, pwEff, ph)
      x.globalAlpha = 1
    }
    x.strokeStyle = '#102A1D'
    x.lineWidth = 1.5
    x.strokeRect(ox, y, pwEff, ph)
    x.fillStyle = '#4A5A4D'
    x.font = '400 14px "Geist Mono Variable", monospace'
    x.fillText(label, ox, y + ph + 22)
  }
  drawFit(img, pad, 'Foto asli')
  if (heat) drawFit(img, pad + pw + gap, `Grad-CAM untuk kelas ${CLASS_META[g!.target_class].id}`, heat)

  y += ph + 60

  const m = CLASS_META[r.label]
  x.fillStyle = m.color
  x.fillRect(pad, y - 6, 14, 14)
  x.fillStyle = '#182019'
  x.font = '700 30px "Bricolage Grotesque Variable", sans-serif'
  x.fillText(`${r.label_id}  ·  ${pct(r.confidence)}`, pad + 26, y + 8)
  y += 36
  for (const k of CLASS_ORDER) {
    const p = r.probabilities[k]
    x.fillStyle = '#182019'
    x.font = '500 17px "DM Sans Variable", sans-serif'
    x.fillText(CLASS_META[k].id, pad, y + 20)
    x.fillStyle = '#DCE3D0'
    x.fillRect(pad + 190, y + 6, 700, 18)
    x.fillStyle = CLASS_META[k].color
    x.fillRect(pad + 190, y + 6, 700 * p, 18)
    x.fillStyle = '#182019'
    x.font = '500 16px "Geist Mono Variable", monospace'
    x.fillText(pct(p), pad + 910, y + 21)
    y += 44
  }
  y += 18
  x.fillStyle = '#4A5A4D'
  x.font = '400 14px "Geist Mono Variable", monospace'
  x.fillText(`${r.architecture}  ·  input ${r.input_size.join('×')}  ·  inferensi ${r.inference_ms.toFixed(1)} ms (CPU server)`, pad, y)
  y += 26
  x.font = '400 14px "DM Sans Variable", sans-serif'
  const note = [
    'Confidence adalah skor keyakinan model (softmax), bukan jaminan bahwa prediksi benar.',
    'Grad-CAM menunjukkan area yang memengaruhi prediksi. Peta ini tidak menunjukkan batas objek. Deteksi objek dilakukan terpisah sebelum klasifikasi.',
  ]
  note.forEach((t, i) => x.fillText(t, pad, y + i * 21))

  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('toBlob gagal'))), 'image/png'))
}

export function downloadBlob(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

/** The original and the server heatmap share the same pixel rectangle. */
export async function comparisonImage(url: string, cam: GradcamResponse, opacity: number): Promise<Blob> {
  const [im, heat] = await Promise.all([load(url), load('data:image/png;base64,' + cam.heatmap_png_base64)])
  const scale = Math.min(1500/im.width, 1800/im.height)
  const w = Math.round(im.width*scale), h = Math.round(im.height*scale)
  const slot = Math.max(380, w)
  const c = document.createElement('canvas')
  c.width = slot*2+96
  c.height = h+148
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#102a1d'
  ctx.fillRect(0,0,c.width,c.height)
  ctx.fillStyle = '#d4f478'
  ctx.font = 'bold 34px "DM Sans Variable", sans-serif'
  ctx.fillText('BananaLens',32,50)
  ;[0,1].forEach(i => {
    const x=32+(slot-w)/2+i*(slot+32)
    ctx.fillStyle='white'
    ctx.fillRect(x,78,w,h)
    ctx.drawImage(im,x,78,w,h)
    if (i) {
      ctx.globalAlpha=opacity
      ctx.drawImage(heat,x,78,w,h)
      ctx.globalAlpha=1
    }
    ctx.font = '26px "DM Sans Variable", sans-serif'
    ctx.fillText(i ? 'Grad-CAM · '+Math.round(opacity*100)+'%' : 'Foto asli',32+i*(slot+32),h+120)
  })
  return new Promise((resolve,reject) => c.toBlob(b => b ? resolve(b) : reject(new Error('PNG')), 'image/png'))
}
