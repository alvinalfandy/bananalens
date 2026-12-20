import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import type { GradcamResponse, PredictResponse } from './api'
import { nf, pct } from './format'
import { CLASS_META, CLASS_ORDER } from './classes'

async function image(src: string) {
  const el = new Image()
  el.src = src
  await el.decode()
  return el
}

function color(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  return rgb((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}

export async function pdfReport(url: string, r: PredictResponse, g: GradcamResponse, time: string) {
  const doc = await PDFDocument.create()
  doc.setTitle('BananaLens | Analisis kematangan pisang')
  doc.setAuthor('BananaLens')
  const [regular, bold, mono, photo, heat, logo] = await Promise.all([
    doc.embedFont(StandardFonts.Helvetica), doc.embedFont(StandardFonts.HelveticaBold), doc.embedFont(StandardFonts.Courier),
    image(url), image('data:image/png;base64,' + g.heatmap_png_base64), image('/brand/mascot.webp')
  ])
  const page = doc.addPage([595,842])
  const jungle = '#102A1D', lime = '#D4F478', ivory = '#FAFBF6', muted = '#485E50'
  const box = (x: number, top: number, width: number, height: number, fill: string) =>
    page.drawRectangle({x, y: 842-top-height, width, height, color: color(fill)})
  const text = (s: string,x: number,top: number,size=11, font=regular,fill=jungle) =>
    page.drawText(s,{x,y:842-top-size,font,size,color:color(fill)})
  const c = document.createElement('canvas')
  const ctx=c.getContext('2d')!
  c.width=c.height=128
  ctx.drawImage(logo,0,0,128,128)
  const mark = await doc.embedPng(c.toDataURL())
  box(0,0,595,842,ivory)
  box(0,0,595,112,jungle)
  page.drawImage(mark,{x:36,y:798,width:30,height:30})
  text('Banana',72,21,16,bold,ivory)
  text('Lens',72+bold.widthOfTextAtSize('Banana',16),21,16,bold,'#F5CE42')
  text('ANALISIS KEMATANGAN',36,66,18,bold,lime)
  text('WAKTU ANALISIS',380,51,9,mono,lime)
  text(new Date(time).toLocaleString('id-ID',{ dateStyle: 'medium', timeStyle: 'medium' }),380,67,11,regular,ivory)
  text('PREDIKSI',36,134,10,mono,muted)
  text(r.label_id,36,151,28,bold)
  text('CONFIDENCE',410,134,10,mono,muted)
  text(pct(r.confidence),410,151,26,bold)
  const aspect=photo.naturalWidth/photo.naturalHeight
  const w=Math.min(252,196*aspect), h=w/aspect
  c.width=Math.max(1,Math.round(w*4))
  c.height=Math.max(1,Math.round(h*4))
  for (const i of [0,1]) {
    const x=36+271*i
    box(x,208,252,196,'#E9EFE2')
    ctx.fillStyle='white'
    ctx.fillRect(0,0,c.width,c.height)
    ctx.drawImage(photo,0,0,c.width,c.height)
    if (i) {
      ctx.globalAlpha=.75
      ctx.drawImage(heat,0,0,c.width,c.height)
      ctx.globalAlpha=1
    }
    const im=await doc.embedJpg(c.toDataURL('image/jpeg',.92))
    page.drawImage(im,{ x:x+(252-w)/2,y:842-208-(196+h)/2,width:w,height:h })
    text(i ? 'Grad-CAM  /  overlay 75%' : 'Foto asli',x,412,11,bold)
  }
  text('Warna hangat menandai area yang paling mendukung prediksi, tanpa menentukan batas objek.',36,435,10,regular,muted)
  text('Distribusi probabilitas',36,472,17,bold)
  CLASS_ORDER.forEach((key,i) => {
    const top=509+29*i
    const p=r.probabilities[key]
    text(CLASS_META[key].id,36,top,11,key===r.label?bold:regular)
    box(166,top+2,299,9,'#E2E9DC')
    if (p>0) box(166,top+2,299*p,9,CLASS_META[key].color)
    text(pct(p),491,top,11,mono)
  })
  box(36,638,523,1,'#CAD6C4')
  const metrics = [['Detektor',r.validation.detector,nf(r.validation.detection_ms,1)+' ms'],
    ['Klasifikasi',r.architecture,nf(r.inference_ms,1)+' ms'],['Grad-CAM','features[8]',nf(g.gradcam_ms,1)+' ms']]
  metrics.forEach(([label,name,duration],i) => {
    const top=656+23*i
    text(label,36,top,11,bold)
    text(name,166,top)
    text(duration,464,top,10,mono)
  })
  box(36,745,523,60,'#EBF1E2')
  text('Skor keyakinan menunjukkan bobot prediksi model untuk foto ini.',48,757,10,bold)
  text('Akurasi uji 88,18% hanya berlaku untuk klasifikasi pada 296 foto uji BananaID.',48,776,10,regular,muted)
  text('BANANALENS   /   01',36,818,8,mono,muted)
  return new Blob([new Uint8Array(await doc.save())],{type:'application/pdf'})
}
