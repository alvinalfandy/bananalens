import { Component, lazy, Suspense, useCallback, useRef, useState, type ReactNode } from 'react'
import { useReducedMotion } from 'motion/react'
import { Cube, X } from '@phosphor-icons/react'
import BananaPlate from '../BananaPlate'
import { CLASS_META, CLASS_ORDER } from '../../lib/classes'

const Scene = lazy(() => import('../BananaScene'))
const stops = [.065, .35, .69, 1]

class OptionalScene extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? null : this.props.children }
}

export default function Journey() {
  const dialog = useRef<HTMLDialogElement>(null)
  const progress = useRef(stops[0])
  const [value,setValue] = useState(0)
  const [open,setOpen] = useState(false)
  const [ready,setReady] = useState(false)
  const reduced = useReducedMotion()
  const loaded = useCallback(() => setReady(true), [])
  const stage = Math.round(value/100)
  const meta = CLASS_META[CLASS_ORDER[stage]]
  const change = (v: number) => {
    const i = Math.min(2,Math.floor(v/100))
    progress.current = stops[i] + (stops[i+1]-stops[i])*(v/100-i)
    setValue(v)
  }
  return <>
    <button className="btn btn-ghost" onClick={() => { setOpen(true); dialog.current?.showModal() }}>
      <Cube size={22}/>Jelajahi kematangan 3D
    </button>
    <dialog ref={dialog} className="lab-dialog" aria-labelledby="journey-title" onClose={() => { setOpen(false); setReady(false) }}>
      <div className="flex items-center justify-between gap-2">
        <h2 id="journey-title" className="text-2xl">Perubahan kematangan</h2>
        <button aria-label="Tutup ilustrasi" className="grid size-11 place-items-center" onClick={() => dialog.current?.close()}><X size={23}/></button>
      </div>
      <div className="tech-grid-fine relative my-4 h-[clamp(12rem,35svh,21rem)] overflow-hidden rounded-lg bg-[#0c2118]">
        <div aria-hidden="true" className="absolute inset-[17%] rounded-full opacity-25 blur-3xl transition-colors" style={{background:meta.lite}} />
        {!ready && <BananaPlate stage={stage} className="absolute inset-0 m-auto w-4/5"/>}
        {open && window.WebGL2RenderingContext && <OptionalScene><Suspense fallback={null}>
          <Scene study progress={progress} still={!!reduced} onReady={loaded}/>
        </Suspense></OptionalScene>}
      </div>
      <p role="status" className="font-display text-3xl" style={{color:meta.lite}}>{meta.id}</p>
      <p className="mt-2 min-h-14 leading-relaxed text-ivory/85">{meta.cue} {meta.hint}</p>
      <div className="mx-[12.5%]">
        <input type="range" aria-label="Tahap kematangan" aria-valuetext={meta.id} min={0} max={300} value={value}
          className="w-full cursor-ew-resize" style={{accentColor:meta.lite}} onChange={e=>change(+e.target.value)} />
      </div>
      <div className="grid grid-cols-4">
        {CLASS_ORDER.map((k,i) => <button key={k} className="border-t-4 px-0.5 py-3 text-sm leading-tight text-ivory/80 aria-pressed:text-lime max-[380px]:text-xs"
          style={{borderColor:CLASS_META[k].lite}} aria-pressed={i===stage} onClick={()=>change(i*100)}>{CLASS_META[k].id}</button>)}
      </div>
      <p className="mt-4 text-sm text-ivory/80">Geser untuk melihat ilustrasi tahap kematangan. Warna buah dapat berbeda antarvarietas. Ilustrasi ini terpisah dari hasil pemindaian.</p>
    </dialog>
  </>
}
