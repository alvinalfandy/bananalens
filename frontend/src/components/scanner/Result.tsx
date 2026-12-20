import { useState } from 'react'
import { motion } from 'motion/react'
import { Check, ClipboardText, DownloadSimple, FileArrowDown, Info, WarningCircle } from '@phosphor-icons/react'
import type { GradcamResponse, PredictResponse } from '../../lib/api'
import { CLASS_META, CLASS_ORDER } from '../../lib/classes'
import { nf, pct } from '../../lib/format'
import { downloadBlob } from '../../lib/report'
import type { CamState } from './Viewport'

const EASE = [0.16, 1, 0.3, 1] as const
const item = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } } }

/* -------------------------------------------------- cincin confidence */
function ConfidenceRing({ value, color }: { value: number; color: string }) {
  const R = 52
  const C = 2 * Math.PI * R
  const shown = pct(value).slice(0, -1)
  return (
    <div className="relative size-[8.6rem] shrink-0 sm:size-[9.6rem]">
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r={R} fill="none" stroke="rgba(250,251,246,0.12)" strokeWidth="7" />
        {Array.from({ length: 40 }, (_, i) => {
          const a = (i / 40) * Math.PI * 2
          return <line key={i} x1={60 + Math.cos(a) * 60} y1={60 + Math.sin(a) * 60} x2={60 + Math.cos(a) * 57.5} y2={60 + Math.sin(a) * 57.5} stroke="rgba(250,251,246,0.22)" strokeWidth="0.8" />
        })}
        <motion.circle
          cx="60"
          cy="60"
          r={R}
          fill="none"
          stroke={color}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={C}
          initial={{ strokeDashoffset: C }}
          animate={{ strokeDashoffset: C * (1 - value) }}
          transition={{ duration: 1.3, ease: EASE, delay: 0.25 }}
          style={{ filter: `drop-shadow(0 0 6px ${color}88)` }}
        />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <span className="mono text-[1.45rem] font-medium leading-none sm:text-[1.65rem]">
          {shown}
          <span className="text-[0.6em] text-ivory/80">%</span>
        </span>
        <span className="mono mt-1.5 text-[0.7rem] text-ivory/80">Confidence</span>
      </div>
    </div>
  )
}

/* ------------------------------------------------- spektrum kematangan */
function Spectrum({ r }: { r: PredictResponse }) {
  const expected = CLASS_ORDER.reduce((a, k, i) => a + r.probabilities[k] * i, 0) // 0..3
  const left = ((expected + 0.5) / 4) * 100
  return (
    <div className="mt-7">
      <p className="mono text-[0.75rem] text-ivory/80">Posisi pada spektrum kematangan</p>
      <div className="relative mt-5">
        <motion.span
          aria-hidden="true"
          className="absolute -top-3.5 z-10 -translate-x-1/2"
          initial={{ left: '12.5%', opacity: 0 }}
          animate={{ left: `${left}%`, opacity: 1 }}
          transition={{ duration: 1.1, ease: EASE, delay: 0.5 }}
        >
          <svg width="16" height="11" viewBox="0 0 16 11" fill="var(--accent)">
            <path d="M1 1h14L8 10z" stroke="#102a1d" strokeWidth="1.2" strokeLinejoin="round" />
          </svg>
        </motion.span>
        <div className="grid grid-cols-4 gap-1" role="img" aria-label={`Prediksi tahap kematangan: ${CLASS_META[r.label].id}`}>
          {CLASS_ORDER.map((k) => (
            <span key={k} className="h-2.5 transition-opacity duration-500" style={{ background: CLASS_META[k].color, opacity: k === r.label ? 1 : 0.32 }} />
          ))}
        </div>
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1 text-center text-[clamp(.65rem,3.05vw,.8rem)] [overflow-wrap:anywhere] leading-tight sm:text-[0.76rem]" aria-hidden="true">
        {CLASS_ORDER.map((k) => (
          <span key={k} className={k === r.label ? 'font-semibold text-ivory' : 'text-ivory/75'}>
            {CLASS_META[k].id}
          </span>
        ))}
      </div>
      <p className="mt-3 max-w-md text-[0.88rem] leading-relaxed text-ivory/75">Segmen terang menunjukkan prediksi. Panah menandai rata-rata posisi empat tahap, dibobot dengan skor tiap kelas.</p>
    </div>
  )
}

/* ------------------------------------------------------------ panel hasil */
export function ResultPanel({
  url, time, r, cam, camState, onDownloadPng, onDownloadJson, onCopy, busyDl,
}: {
  url: string
  time: string
  r: PredictResponse
  cam: GradcamResponse | null
  camState: CamState
  onDownloadPng: () => Promise<void>
  onDownloadJson: () => void
  onCopy: () => Promise<void>
  busyDl: boolean
}) {
  const m = CLASS_META[r.label]
  const [top, second] = r.ranking
  const gap = r.probabilities[top] - r.probabilities[second]
  const [pdfBusy, setPdfBusy] = useState(false)
  const [exportError, setExportError] = useState('')
  const [flash, setFlash] = useState<'png' | 'json' | 'copy' | null>(null)
  const [hover, setHover] = useState<string | null>(null)
  const done = (k: 'png' | 'json' | 'copy') => {
    setExportError('')
    setFlash(k)
    setTimeout(() => setFlash((f) => (f === k ? null : f)), 2200)
  }

  return (
    <motion.div initial="hidden" animate="show" transition={{ staggerChildren: 0.09 }} className="space-y-4" style={{ ['--accent' as string]: m.lite }}>
      {/* Kepala hasil */}
      <motion.div variants={item} className="panel relative overflow-hidden p-5 sm:p-7">
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 size-[26rem] rounded-full blur-3xl"
          style={{ background: m.color }}
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: [0.4, 1.25, 1], opacity: [0, 0.22, 0.12] }}
          transition={{ duration: 1.5, ease: EASE }}
        />
        <div className="relative">
          <p className="mono text-[0.78rem] text-ivory/80">Prediksi tingkat kematangan</p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 flex-[1_1_14rem]">
              <h2 className="overflow-hidden pb-[0.08em] text-[clamp(1.9rem,3.9vw,3.6rem)] leading-[0.95]" style={{ fontStretch: '80%', fontWeight: 720 }}>
                <motion.span className="block" initial={{ y: '108%' }} animate={{ y: 0 }} transition={{ duration: 0.9, ease: EASE, delay: 0.1 }}>
                  {r.label_id}
                </motion.span>
              </h2>
              <p className="mt-3 flex items-center gap-2 text-[0.92rem] text-ivory/80">
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: m.color, boxShadow: `0 0 10px ${m.color}` }} aria-hidden="true" />
                {m.cue}
              </p>
            </div>
            <ConfidenceRing value={r.confidence} color={m.lite} />
          </div>
          <p className="mt-4 max-w-md text-[1rem] leading-relaxed text-ivory/90">{m.hint}</p>
          <Spectrum r={r} />
        </div>
      </motion.div>

      {/* Probabilitas */}
      <motion.div variants={item} className="panel p-5 sm:p-6">
        <h3 className="text-[1.05rem]" style={{ fontFamily: 'var(--font-sans)', letterSpacing: 0, fontWeight: 650 }}>
          Skor setiap kelas
        </h3>
        <ul className="mt-4 space-y-3" aria-label="Probabilitas setiap kelas" onMouseLeave={() => setHover(null)}>
          {CLASS_ORDER.map((k, i) => {
            const p = r.probabilities[k]
            const on = k === r.label
            return (
              <li
                key={k}
                onMouseEnter={() => setHover(k)}
                className="grid grid-cols-[5rem_1fr_4rem] items-center gap-2 transition-opacity duration-200 sm:grid-cols-[8.6rem_1fr_4.8rem]"
                style={{ opacity: hover && hover !== k ? 0.9 : 1 }}
              >
                <span className={`text-[0.92rem] ${on ? 'font-bold' : 'text-ivory/80'}`}>{CLASS_META[k].id}</span>
                <div className="relative h-3.5 bg-ivory/10" role="img" aria-label={`${CLASS_META[k].id} ${pct(p)}`}>
                  <motion.div
                    className="h-full origin-left"
                    style={{ background: CLASS_META[k].color, boxShadow: on ? `0 0 16px ${CLASS_META[k].color}aa` : 'none', transformOrigin: 'left' }}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: p }}
                    transition={{ duration: 0.9, delay: 0.35 + i * 0.07, ease: EASE }}
                  />
                </div>
                <span className={`mono text-right text-[0.9rem] ${on ? 'text-ivory' : 'text-ivory/75'}`}>{pct(p)}</span>
              </li>
            )
          })}
        </ul>
      </motion.div>

      {/* Catatan */}
      <motion.div variants={item} className="flex gap-3 border-l-2 border-lime/70 bg-ivory/[0.04] p-4 text-[0.92rem] text-ivory/85" role="note">
        <Info size={22} className="mt-0.5 shrink-0 text-lime" aria-hidden="true" />
        <div className="space-y-1.5">
          <p>
            <strong className="text-ivory">Confidence adalah skor keyakinan model</strong>, bukan jaminan bahwa prediksi benar. Akurasi 88,18% berasal dari pengujian klasifikasi kematangan saja.
          </p>
          {gap < 0.15 && (
            <p>
              Dua kelas hampir seimbang: {CLASS_META[top].id} ({pct(r.probabilities[top])}) dan {CLASS_META[second].id} ({pct(r.probabilities[second])}). Pisang mungkin berada di antara dua tahap.
            </p>
          )}
          <p>Detektor bisa melewatkan buah yang tertutup atau mengenali beberapa pisang sebagai satu objek. Gunakan foto satu buah.</p>
        </div>
      </motion.div>

      {/* Telemetri inferensi */}
      <motion.div variants={item} className="panel p-5 sm:p-6">
        <h3 className="text-[1.05rem]" style={{ fontFamily: 'var(--font-sans)', letterSpacing: 0, fontWeight: 650 }}>
          Informasi inferensi
        </h3>
        <dl className="mono mt-4 grid grid-cols-2 gap-x-6 gap-y-3.5 text-[0.82rem] sm:grid-cols-3">
          {[
            ['Deteksi', nf(r.validation.detection_ms, 1) + ' ms'],
            ['Arsitektur', r.architecture],
            ['Input model', `${r.input_size.join(' × ')} px`],
            ['Foto asli', `${r.image.width} × ${r.image.height} px`],
            ['Inferensi', `${nf(r.inference_ms, 1)} ms`],
            ['Waktu klasifikasi total', `${nf(r.request_ms, 0)} ms`],
            ['Perangkat', 'CPU server'],
            ['Grad-CAM', cam ? `${nf(cam.gradcam_ms, 0)} ms` : camState === 'loading' ? 'menghitung…' : 'tidak tersedia'],
            ['Lapisan target', cam ? cam.target_layer : '—'],
          ].map(([k, v]) => (
            <div key={k} className="min-w-0">
              <dt className="text-ivory/75">{k}</dt>
              <dd className="mt-0.5 break-words text-ivory">{v}</dd>
            </div>
          ))}
        </dl>
      </motion.div>

      {cam && <button disabled={pdfBusy} className="btn btn-lime" onClick={async () => {
        setPdfBusy(true)
        setExportError('')
        try {
          const { pdfReport } = await import('../../lib/pdf')
          downloadBlob(await pdfReport(url, r, cam, time), 'bananalens-analisis.pdf')
        } catch {
          setExportError('Laporan PDF tidak dapat dibuat. Coba lagi.')
        } finally { setPdfBusy(false) }
      }}><FileArrowDown size={21}/>{pdfBusy ? 'Menyiapkan PDF…' : 'Unduh laporan PDF'}</button>}
      {/* Ekspor */}
      <motion.div variants={item} className="flex flex-wrap gap-2.5">
        <button
          className="btn btn-ghost"
          disabled={busyDl || camState === 'loading'}
          onClick={async () => {
            try {
              await onDownloadPng()
              done('png')
            } catch {
              setExportError('Laporan gagal dibuat. Coba lagi atau unduh data JSON.')
            }
          }}
        >
          {flash === 'png' ? <Check size={20} weight="bold" /> : <DownloadSimple size={20} weight="bold" />}
          {busyDl ? 'Menyiapkan…' : flash === 'png' ? 'Unduhan dimulai' : 'Unduh laporan PNG'}
        </button>
        <button
          className="btn btn-ghost"
          disabled={camState === 'loading'}
          onClick={() => {
            onDownloadJson()
            done('json')
          }}
        >
          {flash === 'json' ? <Check size={20} weight="bold" /> : <FileArrowDown size={20} />}
          {flash === 'json' ? 'Unduhan dimulai' : 'Unduh data JSON'}
        </button>
        <button
          className="btn btn-ghost"
          onClick={async () => {
            try {
              await onCopy()
              done('copy')
            } catch {
              setExportError('Tidak bisa menyalin. Periksa izin papan klip di browser.')
            }
          }}
        >
          {flash === 'copy' ? <Check size={20} weight="bold" /> : <ClipboardText size={20} />}
          {flash === 'copy' ? 'Tersalin' : 'Salin ringkasan'}
        </button>
        {exportError && <p className="w-full text-[#ffbcaf]" role="alert">{exportError}</p>}
      </motion.div>
    </motion.div>
  )
}

/* ------------------------------------------------------- kontrol Grad-CAM */
export function GradcamControls({ label, camState, camError }: {
  label: string; camState: CamState; camError: string | null
}) {
  if (camState === 'error') return <p role="alert" className="flex gap-2 text-[#ffbcaf]"><WarningCircle size={22}/>{camError}</p>
  if (camState === 'loading') return <p role="status">Menghitung Grad-CAM…</p>
  return <p className="text-[.94rem] leading-relaxed text-ivory/85"><strong className="text-lime">Grad-CAM</strong> · Area kuning hingga merah paling mendukung prediksi {label.toLowerCase()}. Peta ini tidak menunjukkan batas objek.</p>
}
