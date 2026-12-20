import { useEffect, useRef, useState } from 'react'
import { useLive } from './useLive'
import { Camera, ArrowsClockwise, WarningCircle, X } from '@phosphor-icons/react'

export default function CameraCapture({ onCapture, onClose, onFallback }: { onCapture: (b: Blob) => void; onClose: () => void; onFallback: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const [state, setState] = useState<'starting' | 'live' | 'error'>('starting')
  const [msg, setMsg] = useState('')
  const [facing, setFacing] = useState<'user' | 'environment'>('environment')
  const [ratio, setRatio] = useState(4/3)
  const [taking, setTaking] = useState(false)
  const { status, boxes } = useLive(video, state === 'live')
  const hint = status === 'loading' ? 'Menyiapkan deteksi lokal…' : status === 'fallback'
    ? 'Deteksi langsung tidak tersedia. Foto diperiksa saat dianalisis.'
    : boxes.length > 1 ? 'Pisahkan satu pisang' : boxes.length === 0 ? 'Arahkan kamera ke satu pisang'
    : boxes[0].w * boxes[0].h < .055 ? 'Dekatkan kamera' : 'Pisang terdeteksi'


  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setMsg(window.isSecureContext ? 'Browser ini tidak mendukung akses kamera.' : 'Akses kamera memerlukan koneksi HTTPS.')
        setState('error')
        return
      }
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false })
        if (cancelled) return s.getTracks().forEach((t) => t.stop())
        stream.current = s
        if (video.current) {
          video.current.srcObject = s
          await video.current.play()
        }
        if (!cancelled && video.current) {
          setRatio(video.current.videoWidth / video.current.videoHeight)
          setState('live')
        }
      } catch (e) {
        if (cancelled) return
        stream.current?.getTracks().forEach((t) => t.stop())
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
  }, [facing])

  const snap = () => {
    const v = video.current
    if (!v || !v.videoWidth) return
    setTaking(true)
    const c = document.createElement('canvas')
    c.width = v.videoWidth
    c.height = v.videoHeight
    c.getContext('2d')!.drawImage(v, 0, 0)
    c.toBlob(b => {
      if (video.current !== v) return
      setTaking(false)
      if (b) onCapture(b)
      else setMsg('Pengambilan foto gagal. Coba lagi.')
    }, 'image/jpeg', 0.92)
  }

  if (state === 'error') {
    return (
      <div className="panel relative grid min-h-[22rem] place-items-center p-6" role="alert">
        <div className="brackets text-gold/70" style={{ inset: 10 }} />
        <div className="max-w-sm text-center">
          <WarningCircle size={34} weight="fill" className="mx-auto text-gold" aria-hidden="true" />
          <p className="mt-3 text-[1.02rem] text-ivory/90">{msg}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button className="btn btn-lime !px-3" onClick={onFallback}>
              <Camera size={20} /> Pakai kamera perangkat
            </button>
            <button className="btn btn-ghost" onClick={onClose}>
              Kembali
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="panel p-2.5">
      <div className="relative mx-auto overflow-hidden rounded-md bg-black" style={{ aspectRatio: ratio, width: `min(100%, ${ratio*56}svh)` }}>
        <video ref={video} playsInline muted onResize={e => {
          const v = e.currentTarget
          if (v.videoHeight) setRatio(v.videoWidth/v.videoHeight)
        }} className="absolute inset-0 size-full object-contain" aria-label="Pratinjau kamera" />
        {boxes.map((b,i) => <div key={i} data-live-box aria-hidden="true" className="pointer-events-none absolute rounded border-2 border-lime shadow-[0_0_0_1px_#102a1dbb]"
          style={{ left: b.x*100+'%', top: b.y*100+'%', width: b.w*100+'%', height: b.h*100+'%' }} />)}
        <span className="mono absolute left-3 top-3 bg-jungle/90 px-3 py-1 text-xs text-ivory">{state === 'live' ? 'LIVE SCAN' : 'MEMINTA IZIN KAMERA'}</span>
      </div>
      <p className="my-3 text-center text-sm text-lime" role="status">{state === 'live' && hint}</p>
      {msg && <p role="alert">{msg}</p>}
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-lime flex-1" onClick={snap} disabled={state !== 'live' || taking}>
          <Camera size={20} weight="bold" /> Ambil foto
        </button>
        <button className="btn btn-ghost" disabled={taking || state !== 'live'} onClick={() => {
          setState('starting')
          setFacing(f => f === 'user' ? 'environment' : 'user')
        }} aria-label="Ganti kamera depan atau belakang"><ArrowsClockwise size={20}/>Balik</button>
        <button className="btn btn-ghost" onClick={onClose} aria-label="Tutup kamera">
          <X size={20} /> Tutup
        </button>
      </div>
      <p className="mt-3 text-sm text-ivory/80">Pratinjau tetap di perangkat. Hanya foto yang Anda pilih untuk dianalisis yang dikirim ke server.</p>
    </div>
  )
}
