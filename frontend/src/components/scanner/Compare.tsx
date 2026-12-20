import { useRef, useState } from 'react'
import { ArrowsOut, DownloadSimple, MagnifyingGlassMinus, MagnifyingGlassPlus, X } from '@phosphor-icons/react'
import type { GradcamResponse } from '../../lib/api'
import { downloadBlob, comparisonImage } from '../../lib/report'

export type CompareMode = 'slider' | 'original' | 'heatmap' | 'overlay' | 'side'
export type Dims = { w: number; h: number } | null

export const frameStyle = (dims: Dims): React.CSSProperties => ({
  aspectRatio: dims ? `${dims.w}/${dims.h}` : '4/3',
  maxHeight: 'var(--frame-height, 62svh)',
  width: dims ? `min(100%, calc(var(--frame-height, 62svh) * ${dims.w / dims.h}))` : '100%',
})

const MODES = [['slider', 'Penggeser'], ['original', 'Original'], ['heatmap', 'Heatmap'], ['overlay', 'Overlay'], ['side', 'Berdampingan']] as const
type Props = {
  url: string; dims: Dims; cam: GradcamResponse
  mode: CompareMode; setMode: (mode: CompareMode) => void
  opacity: number; setOpacity: (value: number) => void
}
const clamp = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v))

export default function Compare({ url, dims, cam, mode, setMode, opacity, setOpacity }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const drag = useRef<{ kind: 'slide' | 'pan'; x: number; y: number; u: number; v: number } | null>(null)
  const [pos, setPos] = useState(50)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [full, setFull] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const slider = mode === 'slider'
  const transform = `translate(${pan.x}%,${pan.y}%) scale(${zoom})`
  const heat = 'data:image/png;base64,' + cam.heatmap_png_base64

  function magnify(z: number) {
    setZoom(z)
    const limit = (z-1)*50
    setPan(p => ({ x: clamp(p.x,limit), y: clamp(p.y,limit) }))
  }

  async function download() {
    setBusy(true)
    setFailed(false)
    try {
      downloadBlob(await comparisonImage(url,cam,opacity), 'bananalens-perbandingan.png')
    } catch { setFailed(true) }
    finally { setBusy(false) }
  }

  function surface(view: CompareMode) {
    const move = (e: React.PointerEvent<HTMLDivElement>) => {
      const d = drag.current
      if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return
      const b = e.currentTarget.getBoundingClientRect()
      if (d.kind === 'slide') {
        setPos(Math.min(100, Math.max(0, (e.clientX - b.left) / b.width * 100)))
      } else {
        const limit = (zoom-1)*50
        setPan({ x: clamp(d.u+(e.clientX-d.x)*100/b.width,limit), y: clamp(d.v+(e.clientY-d.y)*100/b.height,limit) })
      }
    }
    return <div className="relative mx-auto select-none overflow-hidden bg-[#09170f]" style={{
      ...frameStyle(dims), touchAction: zoom > 1 ? 'none' : slider ? 'pan-y' : 'auto',
      cursor: zoom > 1 ? 'grab' : slider ? 'ew-resize' : 'auto',
    }}
      onPointerDown={e => {
        if ((!slider && zoom === 1) || !e.isPrimary) return
        const slide = slider && (zoom === 1 || (e.target as HTMLElement).closest('[role=separator]'))
        drag.current = { kind: slide ? 'slide' : 'pan', x: e.clientX, y: e.clientY, u: pan.x, v: pan.y }
        e.currentTarget.setPointerCapture(e.pointerId)
        move(e)
      }}
      onPointerMove={move}
      onLostPointerCapture={() => { drag.current = null }}
    >
      {view !== 'heatmap' && <img src={url} alt="Foto asli" className="absolute inset-0 size-full bg-white object-fill" style={{ transform }} draggable={false} />}
      {view !== 'original' && (
        <div className="pointer-events-none absolute inset-0" style={{ clipPath: slider ? `inset(0 0 0 ${pos}%)` : undefined }}>
          <img src={heat} data-testid="gradcam-overlay" className="size-full object-fill" style={{ transform, opacity: view === 'heatmap' ? 1 : opacity }} alt="Peta Grad-CAM dari model" draggable={false}/>
        </div>
      )}
      {slider && <>
        <span className="mono pointer-events-none absolute left-2 top-2 bg-jungle/90 px-2 py-1 text-xs">Foto asli</span>
        <span className="mono pointer-events-none absolute right-2 top-2 bg-jungle/90 px-2 py-1 text-xs">Grad-CAM</span>
        <div role="separator" tabIndex={0} aria-label="Pembanding foto asli dan Grad-CAM" aria-orientation="vertical" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pos)}
          onKeyDown={e => {
            const step: Record<string,number> = { ArrowLeft:-4, ArrowRight:4, Home:-100, End:100 }
            if (step[e.key]) { e.preventDefault(); setPos(v => Math.max(0,Math.min(100,v+step[e.key]))) }
          }}
          className="absolute inset-y-0 grid w-11 -translate-x-1/2 cursor-ew-resize place-items-center" style={{left: pos+'%'}}>
          <span className="absolute inset-y-0 w-0.5 bg-lime shadow-md" />
          <span className="relative grid size-10 place-items-center rounded-full border border-lime bg-jungle text-xl text-lime">↔</span>
        </div>
      </>}
    </div>
  }

  const inspector = <div className="inspector">
    {mode === 'side' ? <div className="grid grid-cols-2 gap-2">
      <figure>{surface('original')}<figcaption>Foto asli</figcaption></figure>
      <figure>{surface('overlay')}<figcaption>Grad-CAM</figcaption></figure>
    </div> : surface(mode)}
    <div className="viewer-tools">
      <button aria-label="Perkecil" disabled={zoom <= 1} onClick={() => magnify(zoom-.5)}><MagnifyingGlassMinus size={20}/></button>
      <button aria-label="Atur ulang zoom dan posisi" className="mono" onClick={() => magnify(1)}>{zoom*100}%</button>
      <button aria-label="Perbesar" disabled={zoom >= 5} onClick={() => magnify(zoom+.5)}><MagnifyingGlassPlus size={20}/></button>
      <button aria-label="Unduh perbandingan PNG" title="Unduh foto asli dan overlay" disabled={busy} onClick={download}><DownloadSimple size={20}/></button>
      {full ? <button aria-label="Tutup layar penuh" onClick={() => dialog.current?.close()}><X size={22}/></button> :
        <button aria-label="Layar penuh" onClick={() => { setFull(true); dialog.current?.showModal() }}><ArrowsOut size={21}/></button>}
    </div>
    <div role="group" aria-label="Mode tampilan" className="viewer-modes">
      {MODES.map(([key, label]) => <button key={key} aria-pressed={mode===key} onClick={() => setMode(key)}>{label}</button>)}
    </div>
    {mode !== 'original' && mode !== 'heatmap' && <label className="mt-2 flex items-center gap-3 text-sm">
      Opasitas <input className="range-lab min-w-0 flex-1" type="range" min={0} max={1} step={.05} value={opacity} onChange={e=>setOpacity(+e.target.value)}/>
      <span className="mono w-11">{Math.round(opacity*100)}%</span>
    </label>}
    <p className="mt-1 text-sm text-ivory/80">{zoom>1 ? 'Seret foto untuk menggeser tampilan.' : slider ? 'Geser garis untuk membandingkan foto dan Grad-CAM.' : 'Perbesar foto untuk meninjau detail.'}</p>
    {failed && <p role="alert">Gagal membuat perbandingan. Coba lagi.</p>}
  </div>
  return <>
    {!full ? inspector : <div style={frameStyle(dims)}/>}
    <dialog ref={dialog} className="lab-dialog image-dialog" aria-label="Inspeksi Grad-CAM" onClose={() => setFull(false)}>
      {full && inspector}
    </dialog>
  </>
}
