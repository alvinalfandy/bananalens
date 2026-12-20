import { useRef, useState } from 'react'
import { BookmarkSimple, Check, ClockCounterClockwise, Trash, X } from '@phosphor-icons/react'
import type { PredictResponse } from '../../lib/api'
import { CLASS_META, CLASS_ORDER } from '../../lib/classes'
import { nf, pct } from '../../lib/format'

interface Entry { time: string; result: PredictResponse; thumbnail: string }
const unavailable = 'Riwayat tidak dapat diakses. Periksa ruang dan izin penyimpanan browser.'

function transaction<T>(mode: IDBTransactionMode, op: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const request = indexedDB.open('bananalens-local', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('scans', { keyPath: 'time' })
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      const tx = db.transaction('scans', mode)
      const task = op(tx.objectStore('scans'))
      tx.oncomplete = () => { db.close(); resolve(task.result) }
      tx.onabort = () => { db.close(); reject(tx.error) }
    }
  })
}

export function SaveScan({ url, result, time }: { url: string; result: PredictResponse; time: string }) {
  const [status, setStatus] = useState<'ready'|'busy'|'saved'|'failed'>('ready')
  async function save() {
    setStatus('busy')
    try {
      const image = new Image()
      image.src = url
      await image.decode()
      const c = document.createElement('canvas')
      const k = Math.min(1, 440 / Math.max(image.width, image.height))
      c.width = Math.max(1, Math.round(image.width * k))
      c.height = Math.max(1, Math.round(image.height * k))
      const ctx = c.getContext('2d')!
      ctx.fillStyle = 'white'
      ctx.fillRect(0,0,c.width,c.height)
      ctx.drawImage(image,0,0,c.width,c.height)
      const entry: Entry = { time, result, thumbnail: c.toDataURL('image/jpeg', .78) }
      await transaction('readwrite', s => s.put(entry))
      setStatus('saved')
      window.setTimeout(() => setStatus('ready'), 2400)
    } catch { setStatus('failed') }
  }
  return <>
    <button disabled={status === 'busy' || status === 'saved'} onClick={save} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-lime">
      {status === 'saved' ? <Check size={20}/> : <BookmarkSimple size={20}/>}
      {status === 'saved' ? 'Tersimpan di perangkat' : status === 'busy' ? 'Menyimpan…' : 'Simpan ke riwayat lokal'}
    </button>
    {status === 'failed' && <p role="alert">{unavailable}</p>}
  </>
}

export function HistoryButton() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [entries, setEntries] = useState<Entry[]>([])
  const [failed, setFailed] = useState(false)
  const [clear, setClear] = useState(false)
  async function open() {
    setFailed(false)
    setClear(false)
    dialog.current?.showModal()
    try {
      const list = await transaction<Entry[]>('readonly', s => s.getAll())
      setEntries(list.reverse())
    } catch { setFailed(true) }
  }
  async function remove(time?: string) {
    try {
      await transaction('readwrite', s => time ? s.delete(time) : s.clear())
      setEntries(prev => prev.filter(e => time && e.time !== time))
      setClear(false)
    } catch { setFailed(true) }
  }
  return <>
    <button className="btn btn-ghost btn-nav" onClick={open}><ClockCounterClockwise size={20}/>Riwayat</button>
    <dialog ref={dialog} className="lab-dialog" aria-labelledby="history-title" onClose={() => setEntries([])}>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-2xl" id="history-title">Riwayat lokal</h2>
        <button aria-label="Tutup riwayat" className="grid size-11 place-items-center" onClick={() => dialog.current?.close()}><X size={24}/></button>
      </div>
      <p className="mb-5 mt-2 text-sm leading-relaxed text-ivory/80">Saat Anda memilih Simpan, browser menyimpan gambar kecil dan rincian prediksi di perangkat ini. Foto asli dan Grad-CAM tidak masuk riwayat. Siapa pun yang menggunakan profil browser ini dapat membukanya.</p>
      {failed ? <p role="alert">{unavailable}</p> : !entries.length ? <p className="border-t border-ivory/20 py-6">Belum ada hasil yang disimpan.</p> : <>
        {entries.map(e => <div key={e.time} className="flex items-start gap-2 border-t border-ivory/20 py-4">
          <details className="min-w-0 flex-1">
            <summary className="flex cursor-pointer items-center gap-3">
              <img src={e.thumbnail} className="size-16 rounded bg-black/20 object-contain" alt="" />
              <span>
                <strong className="text-lg">{e.result.label_id} <span className="text-lime">{pct(e.result.confidence)}</span></strong>
                <span className="mt-1 block text-sm text-ivory/80">{new Date(e.time).toLocaleString('id-ID')} · Detail</span>
              </span>
            </summary>
            <img src={e.thumbnail} alt="Foto tersimpan" className="my-4 max-h-52 max-w-full rounded" />
            {CLASS_ORDER.map(k => <p className="flex justify-between gap-2 py-1 text-sm" key={k}>{CLASS_META[k].id}<span className="mono">{pct(e.result.probabilities[k])}</span></p>)}
            <p className="mt-3 text-sm text-ivory/75">{e.result.architecture} · Inferensi {nf(e.result.inference_ms,1)} ms</p>
          </details>
          <button className="grid size-11 place-items-center text-ivory/80" aria-label={`Hapus riwayat ${e.result.label_id}`} onClick={() => remove(e.time)}><Trash size={20}/></button>
        </div>)}
        {clear ? <div className="flex flex-wrap items-center gap-3">
          <span>Hapus semua hasil lokal?</span><button className="btn btn-ghost" onClick={() => setClear(false)}>Batal</button><button className="btn btn-lime" onClick={() => remove()}>Ya, hapus</button>
        </div> : <button className="min-h-11 font-semibold text-[#ffbcaf]" onClick={() => setClear(true)}>Hapus seluruh riwayat</button>}
      </>}
    </dialog>
  </>
}
