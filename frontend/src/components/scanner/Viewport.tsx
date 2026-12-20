import { useState } from 'react'
import { Camera, ImageSquare } from '@phosphor-icons/react'
import Signal from './Signal'
import { MAX_MB } from '../../lib/api'
import type { GradcamResponse } from '../../lib/api'
import { fmtBytes } from '../../lib/format'
import Compare, { frameStyle } from './Compare'
import type { CompareMode, Dims } from './Compare'

export type Phase = 'empty' | 'ready' | 'detecting' | 'rejected' | 'analyzing' | 'done' | 'error'
export type CamState = 'idle' | 'loading' | 'ready' | 'error'

const STATUS: Record<Phase, { t: string; c: string }> = {
  empty: { t: 'SIAGA', c: '#d4f478' },
  ready: { t: 'FOTO SIAP', c: '#d4f478' },
  detecting: { t: 'DETEKSI', c: '#f5ce42' },
  rejected: { t: 'PERIKSA FOTO', c: '#f5ce42' },
  analyzing: { t: 'KLASIFIKASI', c: '#d4f478' },
  done: { t: 'SELESAI', c: '#d4f478' },
  error: { t: 'GAGAL', c: '#ff8a7a' },
}

interface Props {
  url: string | null
  dims: Dims
  meta: { type: string; size: number } | null
  phase: Phase
  drag: boolean
  lite: string
  cam: GradcamResponse | null
  camState: CamState
  mode: CompareMode
  setMode: (mode: CompareMode) => void
  setOpacity: (value: number) => void
  opacity: number
  onPick: () => void
  onCamera: () => void
  onImgError: () => void
  onImgLoad: (d: { w: number; h: number }) => void
}

export default function Viewport(p: Props) {
  const [zoom, setZoom] = useState<{ on: boolean; x: number; y: number }>({ on: false, x: 50, y: 50 })
  const st = STATUS[p.phase]
  const analyzing = p.phase === 'analyzing' || p.phase === 'detecting'
  const showCompare = p.phase === 'done' && p.camState === 'ready' && p.cam && p.url
  const framed = !!p.url && !showCompare

  return (
    <div className="panel p-3 sm:p-4">
      <div className="mono mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[0.8rem] text-ivory/85">
        <span className="flex shrink-0 items-center gap-2">
          <span className={`size-2 rounded-full ${analyzing ? 'dot-live' : ''}`} style={{ background: st.c, color: st.c }} />
          <span style={{ color: st.c }}>{p.camState === 'loading' ? 'GRAD-CAM' : st.t}</span>
        </span>
        <span className="text-right">
          {p.dims ? `${p.dims.w} × ${p.dims.h} px` : 'Menunggu gambar'}
          {p.meta ? ` · ${p.meta.type.replace('image/', '').toUpperCase()} · ${fmtBytes(p.meta.size)}` : ''}
        </span>
      </div>

      <div className={`relative ${framed ? 'mx-auto' : ''}`} style={framed ? frameStyle(p.dims) : undefined}>
        {p.url ? (
          <>
            {showCompare ? (
              <Compare url={p.url} dims={p.dims} cam={p.cam!} mode={p.mode} setMode={p.setMode} setOpacity={p.setOpacity} opacity={p.opacity} />
            ) : (
              <div className="absolute inset-0 overflow-hidden bg-black/40">
                <img
                  src={p.url}
                  alt="Foto pisang yang akan dianalisis"
                  className="size-full bg-white object-contain transition-transform duration-300 ease-out"
                  style={{ transform: zoom.on && !analyzing ? 'scale(2.2)' : 'scale(1)', transformOrigin: `${zoom.x}% ${zoom.y}%` }}
                  onError={p.onImgError}
                  onLoad={(e) => p.onImgLoad({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
                  draggable={false}
                />
                {!analyzing && (
                  <button
                    type="button"
                    aria-pressed={zoom.on}
                    aria-label="Perbesar pratinjau"
                    className="absolute inset-0 outline-offset-[-3px]"
                    style={{ cursor: zoom.on ? 'zoom-out' : 'zoom-in' }}
                    onClick={(e) => {
                      const r = e.currentTarget.getBoundingClientRect()
                      setZoom((z) => ({ on: !z.on, x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }))
                    }}
                    onMouseMove={(e) => {
                      if (!zoom.on) return
                      const r = e.currentTarget.getBoundingClientRect()
                      setZoom({ on: true, x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 })
                    }}
                    onMouseLeave={() => setZoom((z) => ({ ...z, on: false }))}
                  />
                )}
                <div className="tech-grid-fine pointer-events-none absolute inset-0 opacity-35" aria-hidden="true" />
              </div>
            )}

            {/* Laser: umpan balik proses, bukan deteksi objek */}
            {(analyzing || (p.phase === 'done' && p.camState === 'loading')) && (
              <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true" style={{ ['--accent' as string]: p.lite }}>
                <div className="absolute inset-0 bg-jungle/25" />
                <div className="laser" style={{ animationDuration: analyzing ? '1.9s' : '3.4s' }}>
                  <div className="laser-trail" />
                </div>
              </div>
            )}
          </>
        ) : (
          <div
            className={`relative grid min-h-[20rem] place-items-center overflow-hidden px-4 py-8 text-center transition-colors duration-300 sm:min-h-[clamp(22rem,49svh,30rem)] ${p.drag ? 'bg-lime/10' : 'bg-black/25'}`}
          >
            <div className="tech-grid-fine pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
            <div className="relative w-full max-w-sm">
              <Signal phase='empty' />
              <h2 className="mt-5 text-[1.75rem] leading-tight">
                {p.drag ? 'Lepaskan foto di sini' : <><span className="hidden sm:inline">Letakkan foto di sini</span><span className="sm:hidden">Pilih foto pisang</span></>}
              </h2>
              <p className="mt-2 text-[0.95rem] text-ivory/80">JPG, PNG, atau WebP hingga {MAX_MB} MB</p>
              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
                <button className="btn btn-lime" onClick={p.onPick}>
                  <ImageSquare size={20} /> Pilih gambar
                </button>
                <button className="btn btn-ghost" onClick={p.onCamera}>
                  <Camera size={20} /> Live Scan
                </button>
              </div>
              <p className="mono mt-5 hidden text-[0.8rem] text-ivory/75 sm:block">Atau tempel foto dengan Ctrl + V</p>
            </div>
          </div>
        )}

        {/* Braket: bernapas saat siaga, menyempit saat drag, mengunci saat hasil */}
        <div
          hidden={!!showCompare}
          className={`brackets pointer-events-none ${p.drag ? '' : p.phase === 'empty' ? 'brackets-idle' : p.phase === 'done' ? 'brackets-lock' : ''}`}
          style={{ color: p.phase === 'detecting' || p.phase === 'rejected' ? '#f5ce42' : p.drag ? '#d4f478' : p.phase === 'done' ? p.lite : analyzing ? '#d4f478' : 'rgba(212,244,120,0.85)', inset: p.drag ? -6 : -2, ['--s' as string]: p.drag ? '30px' : '22px', ['--b' as string]: '2px' }}
        />
      </div>

      <div className="mt-3 flex items-center gap-3" aria-hidden="true">
        <div className="ruler-x h-1.5 flex-1 opacity-50" />
        <span className="mono text-[0.75rem] text-ivory/75">{p.url ? 'Pratinjau foto' : 'Satu pisang per foto'}</span>
      </div>
    </div>
  )
}
