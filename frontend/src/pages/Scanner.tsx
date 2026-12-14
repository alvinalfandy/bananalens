import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowsClockwise,
  Camera,
  DownloadSimple,
  FileArrowDown,
  ImageSquare,
  Info,
  Trash,
  UploadSimple,
  WarningCircle,
  X,
} from '@phosphor-icons/react'
import { ApiFailure, ACCEPTED, MAX_MB, gradcam, predict, validateFile } from '../lib/api'
import type { GradcamResponse, PredictResponse } from '../lib/api'
import { CLASS_META, CLASS_ORDER } from '../lib/classes'
import { downloadBlob, renderReport } from '../lib/report'

type Phase = 'empty' | 'ready' | 'analyzing' | 'done' | 'error'
type CamState = 'idle' | 'loading' | 'ready' | 'error'

const pct = (v: number, d = 1) => `${(v * 100).toFixed(d).replace('.', ',')}%`

export default function Scanner() {
  const [file, setFile] = useState<File | Blob | null>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null)
  const [phase, setPhase] = useState<Phase>('empty')
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<PredictResponse | null>(null)
  const [cam, setCam] = useState<GradcamResponse | null>(null)
  const [camState, setCamState] = useState<CamState>('idle')
  const [camError, setCamError] = useState<string | null>(null)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [drag, setDrag] = useState(false)
  const [busyDl, setBusyDl] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const captureRef = useRef<HTMLInputElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const resultRef = useRef<HTMLDivElement>(null)

  useEffect(() => () => abortRef.current?.abort(), [])
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url])

  const reset = useCallback(() => {
    abortRef.current?.abort()
    setFile(null)
    setUrl(null)
    setDims(null)
    setResult(null)
    setCam(null)
    setCamState('idle')
    setError(null)
    setPhase('empty')
  }, [])

  const accept = useCallback((f: File | Blob) => {
    if (f instanceof File) {
      const err = validateFile(f)
      if (err) {
        setError(err)
        setPhase((p) => (p === 'empty' ? 'empty' : p))
        return
      }
    }
    abortRef.current?.abort()
    setError(null)
    setResult(null)
    setCam(null)
    setCamState('idle')
    setFile(f)
    setUrl(URL.createObjectURL(f))
    setDims(null)
    setPhase('ready')
    setCameraOpen(false)
  }, [])

  const analyze = useCallback(async () => {
    if (!file) return
    abortRef.current?.abort()
    const ac = new AbortController()
    abortRef.current = ac
    setPhase('analyzing')
    setError(null)
    setResult(null)
    setCam(null)
    setCamState('idle')
    try {
      const r = await predict(file, ac.signal)
      setResult(r)
      setPhase('done')
      setCamState('loading')
      requestAnimationFrame(() => resultRef.current?.focus({ preventScroll: false }))
      try {
        const g = await gradcam(file, ac.signal)
        setCam(g)
        setCamState('ready')
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
        setCamError(e instanceof ApiFailure ? e.message : 'Grad-CAM gagal dibuat.')
        setCamState('error')
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
      setError(e instanceof ApiFailure ? e.message : 'Terjadi kesalahan tak terduga. Coba lagi.')
      setPhase('error')
    }
  }, [file])

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDrag(false)
    const f = e.dataTransfer.files?.[0]
    if (f) accept(f)
  }

  const downloadPng = async () => {
    if (!url || !result) return
    setBusyDl(true)
    try {
      downloadBlob(await renderReport(url, result, cam), `bananalens-${result.label.toLowerCase()}.png`)
    } finally {
      setBusyDl(false)
    }
  }
  const downloadJson = () => {
    if (!result) return
    const { heatmap_png_base64: _omit, ...camMeta } = cam ?? ({} as GradcamResponse)
    downloadBlob(
      new Blob([JSON.stringify({ dihasilkan: new Date().toISOString(), prediksi: result, gradcam: cam ? camMeta : null }, null, 2)], { type: 'application/json' }),
      `bananalens-${result.label.toLowerCase()}.json`,
    )
  }

  const analyzing = phase === 'analyzing'

  return (
    <main className="px-5 pb-24 pt-28 sm:px-8">
      <div className="mx-auto max-w-[1440px]">
        <header className="max-w-3xl">
          <h1 className="text-[clamp(2.4rem,5.5vw,4.8rem)] leading-[0.95]" style={{ fontStretch: '80%', fontWeight: 720 }}>
            Pemindai kematangan
          </h1>
          <p className="mt-4 max-w-xl text-lg text-ink-2">
            Satu pisang per foto, dengan latar yang tidak terlalu ramai dan cahaya cukup. Hasil muncul beserta peta Grad-CAM.
          </p>
        </header>

        <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
          {/* ---------------- Spesimen ---------------- */}
          <section aria-labelledby="h-spesimen" className="lg:sticky lg:top-24 lg:self-start">
            <h2 id="h-spesimen" className="mb-3 text-xl">Spesimen</h2>

            {cameraOpen ? (
              <CameraCapture onCapture={accept} onClose={() => setCameraOpen(false)} onFallback={() => captureRef.current?.click()} />
            ) : url ? (
              <div>
                <div className="relative overflow-hidden border border-ink/80 bg-ivory" style={{ aspectRatio: dims ? `${dims.w}/${dims.h}` : '4/3', maxHeight: '62svh' }}>
                  <img
                    src={url}
                    alt="Foto pisang yang akan dianalisis"
                    className="size-full object-contain"
                    onLoad={(e) => setDims({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
                  />
                  <div className="brackets text-jungle" />
                  {analyzing && (
                    <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
                      <div className="absolute inset-0 bg-jungle/10" />
                      <div className="scanline absolute inset-x-0 top-0 h-[3px] bg-lime shadow-[0_0_18px_6px_rgba(212,244,120,0.75)]" style={{ height: 3, top: 0 }} />
                    </div>
                  )}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button className="btn btn-ink flex-1 sm:flex-none" onClick={analyze} disabled={analyzing}>
                    {analyzing ? (
                      <>
                        <Spinner /> Menganalisis…
                      </>
                    ) : phase === 'done' ? (
                      <>
                        <ArrowsClockwise size={20} weight="bold" /> Analisis ulang
                      </>
                    ) : (
                      'Mulai analisis'
                    )}
                  </button>
                  <button className="btn btn-ghost" onClick={() => inputRef.current?.click()} disabled={analyzing}>
                    <ImageSquare size={20} /> Ganti gambar
                  </button>
                  <button className="btn btn-ghost" onClick={reset} aria-label="Hapus gambar">
                    <Trash size={20} /> Hapus
                  </button>
                </div>
              </div>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  setDrag(true)
                }}
                onDragLeave={() => setDrag(false)}
                onDrop={onDrop}
                className={`relative grid min-h-[22rem] place-items-center border border-ink/80 p-6 text-center transition-colors ${drag ? 'bg-lime/40' : 'bg-ivory'}`}
              >
                <div className="brackets text-jungle" />
                <div className="max-w-xs">
                  <UploadSimple size={40} className="mx-auto text-jungle" aria-hidden="true" />
                  <p className="mt-4 font-display text-2xl font-semibold">Letakkan foto di sini</p>
                  <p className="mt-2 text-sm text-ink-2">
                    JPG, PNG, atau WebP, maksimal {MAX_MB} MB.
                  </p>
                  <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-center">
                    <button className="btn btn-ink" onClick={() => inputRef.current?.click()}>
                      <ImageSquare size={20} /> Pilih gambar
                    </button>
                    <button className="btn btn-ghost" onClick={() => setCameraOpen(true)}>
                      <Camera size={20} /> Ambil foto
                    </button>
                  </div>
                </div>
              </div>
            )}

            <input ref={inputRef} type="file" accept={ACCEPTED.join(',')} className="sr-only" tabIndex={-1} aria-label="Pilih berkas gambar" onChange={(e) => { const f = e.target.files?.[0]; if (f) accept(f); e.target.value = '' }} />
            <input ref={captureRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-label="Ambil foto dengan kamera perangkat" onChange={(e) => { const f = e.target.files?.[0]; if (f) accept(f); e.target.value = '' }} />

            <div role="status" aria-live="polite" className="mt-4 min-h-6">
              {error && phase !== 'error' && (
                <p className="flex items-start gap-2 text-[0.95rem] font-medium text-[#8c2f1d]">
                  <WarningCircle size={22} weight="fill" className="mt-0.5 shrink-0" /> {error}
                </p>
              )}
              {analyzing && <p className="text-[0.95rem] text-ink-2">Server sedang memproses gambar.</p>}
            </div>
          </section>

          {/* ---------------- Hasil ---------------- */}
          <section aria-labelledby="h-hasil" className="min-w-0">
            <h2 id="h-hasil" className="mb-3 text-xl">Hasil</h2>
            <div ref={resultRef} tabIndex={-1} className="outline-none">
              <AnimatePresence mode="wait">
                {phase === 'done' && result && url ? (
                  <motion.div key="done" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.4, ease: [0.25, 1, 0.5, 1] }}>
                    <ResultView r={result} url={url} dims={dims} cam={cam} camState={camState} camError={camError} onDownloadPng={downloadPng} onDownloadJson={downloadJson} busyDl={busyDl} />
                  </motion.div>
                ) : phase === 'error' ? (
                  <motion.div key="err" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="border border-[#8c2f1d]/60 bg-[#fbeee9] p-6" role="alert">
                    <p className="flex items-center gap-2 font-display text-xl font-semibold text-[#6e2112]">
                      <WarningCircle size={26} weight="fill" /> Analisis gagal
                    </p>
                    <p className="mt-2 text-[#4a1a10]">{error}</p>
                    <button className="btn btn-ink mt-5" onClick={analyze}>
                      <ArrowsClockwise size={20} weight="bold" /> Coba lagi
                    </button>
                  </motion.div>
                ) : analyzing ? (
                  <motion.div key="load" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid min-h-[22rem] place-items-center border border-line bg-ivory p-8 text-center">
                    <div>
                      <Spinner big />
                      <p className="mt-5 font-display text-2xl font-semibold">Membaca kematangan…</p>
                      <p className="mt-1 text-ink-2">Waktu proses bergantung pada ukuran gambar dan beban server.</p>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="border border-dashed border-ink/40 p-8">
                    <p className="font-display text-2xl font-semibold">Belum ada hasil</p>
                    <p className="mt-2 max-w-md text-ink-2">
                      {phase === 'ready' ? 'Tekan “Mulai analisis” untuk menjalankan model.' : 'Pilih atau ambil foto pisang untuk memulai.'}
                    </p>
                    <ul className="mt-6 grid gap-2 text-[0.95rem] sm:grid-cols-2">
                      {CLASS_ORDER.map((k) => (
                        <li key={k} className="flex items-center gap-2.5">
                          <span className="size-3 shrink-0 rounded-full" style={{ background: CLASS_META[k].color }} />
                          <span><strong className="font-semibold">{CLASS_META[k].id}</strong>: {CLASS_META[k].cue}</span>
                        </li>
                      ))}
                    </ul>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}

function Spinner({ big }: { big?: boolean }) {
  const s = big ? 40 : 18
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" className={`animate-spin ${big ? 'mx-auto text-jungle' : ''}`} role="img" aria-label="Memproses">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

/* ---------------------------------------------------------------- hasil */
function ResultView({
  r, url, dims, cam, camState, camError, onDownloadPng, onDownloadJson, busyDl,
}: {
  r: PredictResponse
  url: string
  dims: { w: number; h: number } | null
  cam: GradcamResponse | null
  camState: CamState
  camError: string | null
  onDownloadPng: () => void
  onDownloadJson: () => void
  busyDl: boolean
}) {
  const m = CLASS_META[r.label]
  const [top, second] = r.ranking
  const gap = r.probabilities[top] - r.probabilities[second]
  const [mode, setMode] = useState<'overlay' | 'side'>('overlay')
  const [showCam, setShowCam] = useState(true)
  const [opacity, setOpacity] = useState(0.7)

  return (
    <div className="space-y-8">
      <div className="border border-ink/80 bg-ivory p-5 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mono text-sm text-ink-2">Prediksi tingkat kematangan</p>
            <p className="mt-1 flex items-center gap-3 font-display text-[clamp(2.4rem,6vw,4.2rem)] leading-none" style={{ fontStretch: '82%', fontWeight: 720 }}>
              <span className="size-[0.5em] shrink-0 rounded-full" style={{ background: m.color }} aria-hidden="true" />
              {r.label_id}
            </p>
          </div>
          <div className="text-right">
            <p className="mono text-sm text-ink-2">Skor keyakinan</p>
            <p className="mono text-4xl font-medium">{pct(r.confidence)}</p>
          </div>
        </div>
        <p className="mt-4 max-w-xl text-[1.02rem]">{m.hint}</p>

        <h3 className="mt-7 text-base font-semibold" style={{ fontFamily: 'var(--font-sans)', letterSpacing: 0 }}>Skor setiap kelas</h3>
        <ul className="mt-3 space-y-2.5" aria-label="Probabilitas setiap kelas">
          {CLASS_ORDER.map((k, i) => {
            const p = r.probabilities[k]
            return (
              <li key={k} className="grid grid-cols-[7.2rem_1fr_4.2rem] items-center gap-3 sm:grid-cols-[9rem_1fr_4.6rem]">
                <span className={`text-[0.95rem] ${k === r.label ? 'font-bold' : ''}`}>{CLASS_META[k].id}</span>
                <div className="h-4 bg-[#dde4d1]" role="img" aria-label={`${CLASS_META[k].id} ${pct(p, 2)}`}>
                  <motion.div className="h-full" style={{ background: CLASS_META[k].color, originX: 0 }} initial={{ scaleX: 0 }} animate={{ scaleX: Math.max(p, 0.004) }} transition={{ duration: 0.7, delay: 0.1 + i * 0.06, ease: [0.16, 1, 0.3, 1] }} />
                </div>
                <span className="mono text-right text-[0.92rem]">{pct(p, 2)}</span>
              </li>
            )
          })}
        </ul>

        <dl className="mono mt-6 grid grid-cols-2 gap-x-6 gap-y-1 border-t border-line pt-4 text-[0.82rem] text-ink-2 sm:grid-cols-4">
          <div><dt>Arsitektur</dt><dd className="text-ink">{r.architecture}</dd></div>
          <div><dt>Input model</dt><dd className="text-ink">{r.input_size.join(' × ')} px</dd></div>
          <div><dt>Waktu inferensi</dt><dd className="text-ink">{r.inference_ms.toFixed(1)} ms</dd></div>
          <div><dt>Perangkat</dt><dd className="text-ink">CPU server</dd></div>
        </dl>
      </div>

      <div className="flex gap-3 border-l-4 border-jungle bg-ivory p-4 text-[0.95rem]" role="note">
        <Info size={22} className="mt-0.5 shrink-0" aria-hidden="true" />
        <div className="space-y-1.5">
          <p>Skor keyakinan menunjukkan tingkat kepastian model, bukan jaminan prediksi benar.</p>
          {gap < 0.15 && (
            <p>
              Dua kelas teratas memiliki skor berdekatan: {CLASS_META[top].id} dan {CLASS_META[second].id}.
            </p>
          )}
        </div>
      </div>

      {/* Grad-CAM */}
      <div className="border border-ink/80 bg-ivory p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-2xl">Grad-CAM</h3>
            <p className="mt-1 max-w-md text-[0.95rem] text-ink-2">
              Area terang menunjukkan bagian gambar yang paling memengaruhi prediksi {m.id}.
            </p>
          </div>
          {camState === 'ready' && (
            <div className="flex gap-1 border border-ink/80 p-0.5" role="group" aria-label="Mode tampilan">
              {([['overlay', 'Overlay'], ['side', 'Berdampingan']] as const).map(([v, l]) => (
                <button key={v} aria-pressed={mode === v} onClick={() => setMode(v)} className={`min-h-10 px-3 text-sm font-semibold ${mode === v ? 'bg-jungle text-ivory' : 'hover:bg-line/60'}`}>
                  {l}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-5">
          {camState === 'loading' && (
            <div className="grid min-h-48 place-items-center border border-dashed border-ink/30 text-center" role="status">
              <div><Spinner big /><p className="mt-3 text-ink-2">Menghitung Grad-CAM dari gradien model…</p></div>
            </div>
          )}
          {camState === 'error' && (
            <p role="alert" className="flex items-center gap-2 text-[#8c2f1d]"><WarningCircle size={22} weight="fill" /> {camError}</p>
          )}
          {camState === 'ready' && cam && (
            <>
              <div className={mode === 'side' ? 'grid gap-4 sm:grid-cols-2' : ''}>
                <CamFrame url={url} dims={dims} label="Foto asli" show={mode === 'side' || !showCam} />
                {(mode === 'side' || showCam) && <CamFrame url={url} dims={dims} cam={cam} opacity={opacity} label={`Grad-CAM, kelas ${cam.target_class}`} overlay />}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
                {mode === 'overlay' && (
                  <>
                    <label className="flex items-center gap-2 text-sm font-medium">
                      <input type="checkbox" checked={showCam} onChange={(e) => setShowCam(e.target.checked)} className="size-5 accent-jungle" />
                      Tampilkan heatmap
                    </label>
                    <label className="flex min-w-[14rem] flex-1 items-center gap-3 text-sm font-medium">
                      Opasitas
                      <input type="range" min={0} max={1} step={0.05} value={opacity} disabled={!showCam} onChange={(e) => setOpacity(+e.target.value)} className="flex-1" aria-valuetext={`${Math.round(opacity * 100)} persen`} />
                      <span className="mono w-10 text-right">{Math.round(opacity * 100)}%</span>
                    </label>
                  </>
                )}
              </div>
              <p className="mono mt-3 text-[0.78rem] text-ink-2">
                Lapisan target: {cam.target_layer}. Dihitung dalam {cam.gradcam_ms.toFixed(0)} ms.
              </p>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <button className="btn btn-ink" onClick={onDownloadPng} disabled={busyDl}>
          <DownloadSimple size={20} weight="bold" /> {busyDl ? 'Menyiapkan…' : 'Unduh laporan PNG'}
        </button>
        <button className="btn btn-ghost" onClick={onDownloadJson}>
          <FileArrowDown size={20} /> Unduh data JSON
        </button>
      </div>
    </div>
  )
}

function CamFrame({ url, dims, cam, opacity = 0.7, label, overlay, show = true }: { url: string; dims: { w: number; h: number } | null; cam?: GradcamResponse; opacity?: number; label: string; overlay?: boolean; show?: boolean }) {
  if (!show) return null
  return (
    <figure>
      <div className="relative mx-auto overflow-hidden border border-ink/80 bg-paper" style={{ aspectRatio: dims ? `${dims.w}/${dims.h}` : '4/3', maxHeight: '60svh', width: dims ? `min(100%, calc(60svh * ${dims.w / dims.h}))` : '100%' }}>
        <img src={url} alt={overlay ? '' : 'Foto asli'} className="absolute inset-0 size-full object-fill" />
        {overlay && cam && (
          <img src={`data:image/png;base64,${cam.heatmap_png_base64}`} alt="Heatmap Grad-CAM di atas foto" className="absolute inset-0 size-full object-fill" style={{ opacity }} data-testid="gradcam-overlay" />
        )}
      </div>
      <figcaption className="mono mt-2 text-[0.78rem] text-ink-2">{label}</figcaption>
    </figure>
  )
}

/* --------------------------------------------------------------- kamera */
function CameraCapture({ onCapture, onClose, onFallback }: { onCapture: (b: Blob) => void; onClose: () => void; onFallback: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const [state, setState] = useState<'starting' | 'live' | 'error'>('starting')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setMsg(window.isSecureContext ? 'Browser ini tidak mendukung akses kamera.' : 'Akses kamera memerlukan koneksi HTTPS.')
        setState('error')
        return
      }
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false })
        if (cancelled) return s.getTracks().forEach((t) => t.stop())
        stream.current = s
        if (video.current) {
          video.current.srcObject = s
          await video.current.play().catch(() => undefined)
        }
        setState('live')
      } catch (e) {
        const n = (e as DOMException).name
        setMsg(
          n === 'NotAllowedError' || n === 'SecurityError'
            ? 'Izin kamera ditolak. Aktifkan izin kamera di pengaturan browser, atau gunakan unggah berkas.'
            : n === 'NotFoundError' || n === 'OverconstrainedError'
              ? 'Kamera tidak ditemukan di perangkat ini.'
              : n === 'NotReadableError'
                ? 'Kamera sedang dipakai aplikasi lain.'
                : 'Kamera tidak dapat dibuka.',
        )
        setState('error')
      }
    })()
    return () => {
      cancelled = true
      stream.current?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  const snap = () => {
    const v = video.current
    if (!v || !v.videoWidth) return
    const c = document.createElement('canvas')
    c.width = v.videoWidth
    c.height = v.videoHeight
    c.getContext('2d')!.drawImage(v, 0, 0)
    c.toBlob((b) => b && onCapture(b), 'image/jpeg', 0.92)
  }

  return (
    <div className="border border-ink/80 bg-jungle p-3 text-ivory">
      {state === 'error' ? (
        <div className="p-4" role="alert">
          <p className="flex items-start gap-2"><WarningCircle size={22} weight="fill" className="mt-0.5 shrink-0 text-gold" /> {msg}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="btn btn-lime" onClick={onFallback}><Camera size={20} /> Pakai kamera perangkat</button>
            <button className="btn btn-ghost-dark" onClick={onClose}>Kembali</button>
          </div>
        </div>
      ) : (
        <>
          <div className="relative aspect-[4/3] overflow-hidden bg-black">
            <video ref={video} playsInline muted className="size-full object-cover" aria-label="Pratinjau kamera" />
            <div className="brackets text-lime" style={{ inset: 12 }} />
            {state === 'starting' && <p className="absolute inset-0 grid place-items-center text-sm text-ivory/80">Meminta izin kamera…</p>}
          </div>
          <div className="mt-3 flex gap-2">
            <button className="btn btn-lime flex-1" onClick={snap} disabled={state !== 'live'}><Camera size={20} weight="bold" /> Ambil foto</button>
            <button className="btn btn-ghost-dark" onClick={onClose} aria-label="Tutup kamera"><X size={20} /> Tutup</button>
          </div>
        </>
      )}
    </div>
  )
}

