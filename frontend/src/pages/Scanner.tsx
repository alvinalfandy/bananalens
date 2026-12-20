import { useCallback, useEffect, useRef, useState } from 'react'
import { MotionConfig, motion } from 'motion/react'
import { ArrowsClockwise, Camera, ImageSquare, Lightbulb, LockSimple, Trash, WarningCircle } from '@phosphor-icons/react'
import { ApiFailure, ACCEPTED, scan, health, validateFile } from '../lib/api'
import type { GradcamResponse, PredictResponse } from '../lib/api'
import { CLASS_META, CLASS_ORDER } from '../lib/classes'
import type { ClassKey } from '../lib/classes'
import { nf, pct } from '../lib/format'
import { useElapsed } from '../lib/hooks'
import { downloadBlob, renderReport } from '../lib/report'
import evalData from '../data/evaluation.json'
import Signal from '../components/scanner/Signal'
import { HistoryButton, SaveScan } from '../components/scanner/History'
import BananaPlate from '../components/BananaPlate'
import BotanicalBackdrop from '../components/BotanicalBackdrop'
import CameraCapture from '../components/scanner/Camera'
import Viewport from '../components/scanner/Viewport'
import type { CamState, Phase } from '../components/scanner/Viewport'
import { GradcamControls, ResultPanel } from '../components/scanner/Result'
import type { CompareMode } from '../components/scanner/Compare'

type Server = 'checking' | 'online' | 'offline'
const LIME = '#D4F478'

export default function Scanner() {
  const [analyzedAt, setAnalyzedAt] = useState('')
  const [reason, setReason] = useState('')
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
  const [server, setServer] = useState<Server>('checking')
  const [mode, setMode] = useState<CompareMode>('slider')
  const [opacity, setOpacity] = useState(0.7)
  const [guide, setGuide] = useState<ClassKey>('Ripe')
  const inputRef = useRef<HTMLInputElement>(null)
  const captureRef = useRef<HTMLInputElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const resultRef = useRef<HTMLDivElement>(null)

  const analyzing = phase === 'analyzing' || phase === 'detecting'
  const accent = result && phase === 'done' ? CLASS_META[result.label] : null

  useEffect(() => () => abortRef.current?.abort(), [])
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url])

  // Status server: pemeriksaan nyata ke /api/health
  useEffect(() => {
    const ac = new AbortController()
    health(ac.signal)
      .then((h) => !ac.signal.aborted && setServer(h.model_loaded && h.detector_loaded ? 'online' : 'offline'))
      .catch(() => !ac.signal.aborted && setServer('offline'))
    return () => ac.abort()
  }, [])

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
    setCamError(null)
  }, [])

  const accept = useCallback((f: File | Blob) => {
    const err = validateFile(f)
    if (err) {
      if (phase === 'rejected' || phase === 'error') reset()
      setError(err)
      return
    }
    setOpacity(0.7)
    setMode('slider')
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
  }, [phase, reset])

  // Tempel gambar dari papan klip; seret berkas di mana saja pada halaman
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const f = Array.from(e.clipboardData?.files ?? []).find((x) => x.type.startsWith('image/'))
      if (f) accept(f)
    }
    let depth = 0
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files')
    const enter = (e: DragEvent) => hasFiles(e) && (depth++, setDrag(true))
    const leave = (e: DragEvent) => hasFiles(e) && (depth = Math.max(0, depth - 1)) === 0 && setDrag(false)
    const over = (e: DragEvent) => hasFiles(e) && e.preventDefault()
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      depth = 0
      setDrag(false)
      const f = e.dataTransfer?.files?.[0]
      if (f) accept(f)
    }
    window.addEventListener('paste', onPaste)
    window.addEventListener('dragenter', enter)
    window.addEventListener('dragleave', leave)
    window.addEventListener('dragover', over)
    window.addEventListener('drop', drop)
    return () => {
      window.removeEventListener('paste', onPaste)
      window.removeEventListener('dragenter', enter)
      window.removeEventListener('dragleave', leave)
      window.removeEventListener('dragover', over)
      window.removeEventListener('drop', drop)
    }
  }, [accept])

  const analyze = useCallback(async () => {
    if (!file || !dims || analyzing) return
    abortRef.current?.abort()
    const ac = new AbortController()
    abortRef.current = ac
    setPhase('detecting')
    setReason('')
    setCamError(null)
    setError(null)
    setResult(null)
    setCam(null)
    setCamState('idle')
    let pred: PredictResponse | undefined
    let detected = false
    try {
      for await (const event of scan(file, ac.signal)) {
        if (ac.signal.aborted) return
        if (event.type === 'detected') {
          detected = true
          setPhase('analyzing')
        } else if (event.type === 'prediction' && detected) {
          pred = event.data
          setAnalyzedAt(new Date().toISOString())
          setResult(pred)
          setServer('online')
          setPhase('done')
          setCamState('loading')
        } else if (event.type === 'gradcam' && pred && event.data.target_class === pred.label && event.data.heatmap_png_base64) {
          setCam(event.data)
          setCamState('ready')
          return
        }
      }
      throw new ApiFailure('incomplete', 'Respons server terputus. Coba lagi.', 502)
    } catch (e) {
      if (ac.signal.aborted) return
      const fail = e instanceof ApiFailure ? e : new ApiFailure('network', 'Koneksi terputus. Coba lagi.', 0)
      if (pred) {
        setCamError(fail.message)
        setCamState('error')
        return
      }
      if (fail.code === 'network' || fail.status === 502) setServer('offline')
      setError(fail.message)
      setReason(fail.code)
      setPhase(['no_banana', 'blurry', 'multiple_bananas', 'too_small'].includes(fail.code) ? 'rejected' : 'error')
    }
  }, [file, dims, analyzing])

  useEffect(() => {
    if (phase === 'ready' && dims && window.matchMedia('(max-width: 1023px)').matches) {
      document.getElementById('foto')?.scrollIntoView({ block: 'nearest' })
    }
    if (phase === 'done' || phase === 'error' || phase === 'rejected') {
      // A newly mounted inspector changes the height above the mobile result.
      if (phase === 'done' && camState === 'loading') return
      const panel = resultRef.current
      if (!panel) return
      panel.focus({ preventScroll: true })
      const top = panel.getBoundingClientRect().top
      if (top < 72 || top > window.innerHeight * .45 || window.innerWidth < 1024) {
        panel.scrollIntoView({ block: 'start' })
      }
    }
  }, [phase, dims, camState])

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
      new Blob([JSON.stringify({ dihasilkan: analyzedAt, prediksi: result, gradcam: cam ? camMeta : null }, null, 2)], { type: 'application/json' }),
      `bananalens-${result.label.toLowerCase()}.json`,
    )
  }
  const copySummary = async () => {
    if (!result) return
    const lines = [
      `BananaLens: ${result.label_id} (confidence ${pct(result.confidence)})`,
      ...CLASS_ORDER.map((k) => `${CLASS_META[k].id}: ${pct(result.probabilities[k])}`),
      `${result.architecture}, input ${result.input_size.join('×')}, inferensi ${nf(result.inference_ms, 1)} ms`,
    ]
    await navigator.clipboard.writeText(lines.join('\n'))
  }

  const meta = file ? { type: file.type || 'image/jpeg', size: file.size } : null
  const accentColor = accent?.color ?? LIME
  const lite = accent?.lite ?? LIME

  return (
    <MotionConfig reducedMotion="user">
      <main className="on-dark relative isolate min-h-[100svh] overflow-clip bg-jungle px-4 pb-16 pt-[5.5rem] sm:pt-24 text-ivory sm:px-8" style={{ ['--accent' as string]: accentColor }}>
        <div className="pointer-events-none absolute inset-0 -z-10 opacity-90" aria-hidden="true">
          <BotanicalBackdrop />
        </div>
        <div className="tech-grid pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />
        <div className="mx-auto max-w-[1320px]">
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-[clamp(2.1rem,4.5vw,4rem)] leading-none" style={{ fontStretch: '80%', fontWeight: 720 }}>
                Pemindai <span className="text-lime">kematangan</span>
              </h1>
              <p className="mt-3 max-w-xl text-base leading-relaxed text-ivory/85">
                Pilih foto satu pisang. Kami akan memeriksa objek sebelum menilai kematangannya.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <HistoryButton />
              <div className="mono flex items-center gap-2 text-[0.82rem] text-ivory/90" role="status">
              <span className={`size-2 rounded-full ${server === 'online' ? 'dot-live bg-lime' : server === 'offline' ? 'bg-[#ff9e88]' : 'bg-ivory/50'}`} />
              {server === 'online' ? 'Server siap' : server === 'offline' ? 'Server tidak terjangkau' : 'Memeriksa server…'}
            </div>
            </div>
          </header>

          <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1.16fr)_minmax(0,1fr)] lg:gap-8">
            {/* ---------------- Spesimen ---------------- */}
            <section aria-label="Foto pisang" className="min-w-0 space-y-4" id="foto" data-phase={phase}>
              {cameraOpen ? (
                <CameraCapture onCapture={accept} onClose={() => setCameraOpen(false)} onFallback={() => captureRef.current?.click()} />
              ) : (
                <Viewport
                  key={url}
                  url={url}
                  dims={dims}
                  meta={meta}
                  phase={phase}
                  drag={drag}
                  lite={lite}
                  cam={cam}
                  camState={camState}
                  mode={mode}
                  setMode={setMode}
                  setOpacity={setOpacity}
                  opacity={opacity}
                  onPick={() => inputRef.current?.click()}
                  onCamera={() => setCameraOpen(true)}
                  onImgError={() => {
                    reset()
                    setError('Gambar tidak dapat dibuka. Pilih foto JPG, PNG, atau WebP yang valid.')
                  }}
                  onImgLoad={setDims}
                />
              )}

              {url && !cameraOpen && phase !== 'rejected' && (
                <div className="scan-actions flex flex-wrap gap-2">
                  <button className="btn btn-lime w-full sm:w-auto" onClick={analyze} disabled={analyzing || camState === 'loading' || !dims}>
                    {phase === 'detecting' ? 'Memeriksa foto…' : analyzing ? 'Menganalisis…' : phase === 'done' ? (
                      <>
                        <ArrowsClockwise size={20} weight="bold" /> Analisis ulang
                      </>
                    ) : (
                      'Mulai analisis'
                    )}
                  </button>
                  <button className="btn btn-ghost flex-1 sm:flex-none" onClick={() => inputRef.current?.click()} disabled={analyzing}>
                    <ImageSquare size={20} /> Ganti gambar
                  </button>
                  <button className="btn btn-ghost" onClick={reset} aria-label="Hapus gambar">
                    <Trash size={20} /> Hapus
                  </button>
                </div>
              )}

              {phase === 'done' && result && (
                <GradcamControls
                  label={CLASS_META[result.label].id}
                  camState={camState}
                  camError={camError}
                />
              )}

              <input ref={inputRef} type="file" accept={ACCEPTED.join(',')} className="sr-only" tabIndex={-1} aria-label="Pilih berkas gambar" onChange={(e) => { const f = e.target.files?.[0]; if (f) accept(f); e.target.value = '' }} />
              <input ref={captureRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-label="Ambil foto dengan kamera perangkat" onChange={(e) => { const f = e.target.files?.[0]; if (f) accept(f); e.target.value = '' }} />

              {error && phase !== 'error' && phase !== 'rejected' && (
                <p role="alert" className="flex items-start gap-2 text-base font-medium text-[#ffbcaf]">
                  <WarningCircle size={22} weight="fill" className="mt-0.5 shrink-0" /> {error}
                </p>
              )}
              {!cameraOpen && !url && (
                <p className="flex items-center justify-center gap-2 text-sm text-ivory/80">
                  <LockSimple className="shrink-0" size={17} /> Foto diproses sementara. Riwayat hanya disimpan jika Anda memilihnya.
                </p>
              )}
            </section>

            {/* ---------------- Hasil / instrumen ---------------- */}
            <section aria-label="Panduan dan hasil analisis" className="min-w-0">
              <div ref={resultRef} tabIndex={-1} className="scroll-mt-3 outline-none">
                {phase === 'done' && result ? (
                  <div key="done">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                      <span className="flex items-center gap-3 font-semibold"><Signal phase="done" /> Pisang terdeteksi</span>
                      {url && <SaveScan key={analyzedAt} url={url} result={result} time={analyzedAt} />}
                    </div>
                    <a className="mb-4 inline-flex font-semibold text-lime underline underline-offset-4 lg:hidden" href="#foto">Lihat foto dan Grad-CAM</a>
                    <ResultPanel url={url!} time={analyzedAt} r={result} cam={cam} camState={camState} onDownloadPng={downloadPng} onDownloadJson={downloadJson} onCopy={copySummary} busyDl={busyDl} />
                  </div>
                ) : phase === 'rejected' ? (
                  <motion.div role="alert" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="panel p-6 text-center sm:p-9">
                    <Signal phase="rejected" />
                    <h2 className="mt-5 text-3xl text-gold">{reason === 'multiple_bananas' ? 'Pilih satu pisang' : reason === 'too_small' ? 'Dekatkan kamera' : reason === 'blurry' ? 'Periksa fokus foto' : 'Pisang belum terdeteksi'}</h2>
                    <p className="mx-auto mt-3 max-w-md text-ivory/85">{error}</p>
                    <div className="mt-6 flex flex-wrap justify-center gap-3">
                      <button className="btn btn-lime" onClick={() => inputRef.current?.click()}><ImageSquare size={20} />Pilih foto lain</button>
                      <button className="btn btn-ghost" onClick={() => { reset(); setCameraOpen(true); document.getElementById('foto')?.scrollIntoView() }}><Camera size={20}/>Ambil foto</button>
                      <button className="btn btn-ghost" onClick={reset}>Hapus</button>
                    </div>
                  </motion.div>
                ) : phase === 'error' ? (
                  <motion.div key="err" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="panel border-[#ff8a7a]/50 p-6" role="alert">
                    <Signal phase="error" />
                    <p className="mt-5 flex items-center gap-2 font-display text-xl font-semibold text-[#ffb3a7]">
                      <WarningCircle size={26} weight="fill" /> Analisis gagal
                    </p>
                    <p className="mt-2 text-ivory/90">{error}</p>
                    <button className="btn btn-lime mt-5" onClick={analyze}>
                      <ArrowsClockwise size={20} weight="bold" /> Coba lagi
                    </button>
                  </motion.div>
                ) : analyzing ? (
                  <ScanStatus phase={phase} />
                ) : (
                  <div className="space-y-6 lg:pl-2">
                    <div className="border-t border-ivory/25 pt-5">
                      <p className="mono text-[0.8rem] uppercase tracking-wider text-lime">
                        {phase === 'ready' ? 'Foto siap' : 'Panduan visual'}
                      </p>
                      <h2 className="mt-2 text-[clamp(1.7rem,2.5vw,2.25rem)] leading-tight">
                        {phase === 'ready' ? 'Periksa foto Anda' : 'Empat tahap kematangan'}
                      </h2>
                      <p className="mt-2 leading-relaxed text-ivory/80">
                        {phase === 'ready' ? 'Ketuk foto untuk memperbesar. Pilih Mulai analisis saat foto sudah jelas.' : 'Pilih tahap untuk melihat ciri-cirinya.'}
                      </p>
                      <div className="mt-5 grid grid-cols-4 gap-2 max-[365px]:grid-cols-2" role="group" aria-label="Tahap kematangan">
                        {CLASS_ORDER.map((k, i) => (
                          <button
                            key={k}
                            aria-pressed={guide === k}
                            onClick={() => setGuide(k)}
                            className="group flex min-w-0 flex-col items-center gap-2 rounded-sm pb-2 text-sm leading-tight text-ivory/90 hover:bg-ivory/10 aria-pressed:bg-ivory/10"
                          >
                            <BananaPlate stage={i} className="mt-2 w-[88%] transition-transform group-hover:-translate-y-1" />
                            <span className="h-1 w-full" style={{ background: CLASS_META[k].lite }} />
                            <span className="px-0.5 text-balance text-[clamp(.75rem,3.3vw,.9rem)] [overflow-wrap:anywhere]">{CLASS_META[k].id}</span>
                          </button>
                        ))}
                      </div>
                      <p aria-live="polite" className="mt-5 min-h-[3.3rem] border-l-2 pl-4 text-base leading-relaxed text-ivory/90" style={{ borderColor: CLASS_META[guide].lite }}>
                        <strong style={{ color: CLASS_META[guide].lite }}>{CLASS_META[guide].id}. </strong>
                        {CLASS_META[guide].cue} {CLASS_META[guide].hint}
                      </p>
                    </div>
                    <div className="panel flex gap-3 p-5 text-[0.97rem] leading-relaxed text-ivory/85">
                      <Lightbulb size={23} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
                      <div>
                        <h3 className="mb-1 text-lg text-ivory">Tips mengambil foto</h3>
                        <p>Pastikan seluruh pisang masuk bingkai. Gunakan latar polos dan cahaya merata agar warna kulit terlihat jelas.</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>
          <p className="mono mt-8 flex flex-wrap justify-between gap-3 border-t border-ivory/20 pt-4 text-[0.82rem] text-ivory/80">
            <span>EfficientNet-B0 · 224 × 224 px</span>
            <span>Akurasi uji klasifikasi {nf(evalData.final_test.accuracy)}%</span>
          </p>
        </div>
      </main>
    </MotionConfig>
  )
}

function ScanStatus({ phase }: { phase: Phase }) {
  const elapsed = useElapsed()
  return (
    <div className="panel p-8 text-center">
      <Signal phase={phase}/>
      <h2 className="mt-6 text-2xl" role="status">{phase === 'detecting' ? 'Memeriksa keberadaan pisang…' : 'Menganalisis kematangan…'}</h2>
      <p className="mono mt-3 text-lime">Waktu berjalan {nf(elapsed / 1000, 1)} detik</p>
      <p className="mt-3 text-ivory/85">{phase === 'detecting' ? 'Memeriksa jumlah, ukuran, dan kejelasan objek.' : 'Satu pisang terdeteksi. EfficientNet-B0 sedang menilai foto.'}</p>
    </div>
  )
}
