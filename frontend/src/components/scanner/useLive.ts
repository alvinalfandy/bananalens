import { useEffect, useState, type RefObject } from 'react'
import { BASE } from '../../lib/api'

interface Box { x: number; y: number; w: number; h: number }
interface LiveState { boxes: Box[]; status: 'loading' | 'active' | 'fallback' }
const waiting: LiveState = { boxes: [], status: 'loading' }

export function useLive(video: RefObject<HTMLVideoElement | null>, enabled: boolean) {
  const [live, setLive] = useState<LiveState>(waiting)
  useEffect(() => {
    if (!enabled) { setLive(waiting); return }
    let worker: Worker | undefined
    let timer = 0
    let expired = false
    const stop = () => {
      expired = true
      clearTimeout(timer)
      worker?.terminate()
    }
    const fallback = () => {
      if (expired) return
      stop()
      setLive({ boxes: [], status: 'fallback' })
    }
    const next = async () => {
      const v = video.current
      if (expired || !v) return
      if (document.hidden || v.readyState < 2 || !v.videoWidth) {
        timer = window.setTimeout(next, 500)
        return
      }
      try {
        const scale = Math.min(1, 512 / Math.max(v.videoWidth, v.videoHeight))
        const frame = await createImageBitmap(v, { resizeWidth: Math.round(v.videoWidth*scale), resizeHeight: Math.round(v.videoHeight*scale) })
        if (expired) { frame.close(); return }
        worker?.postMessage({ frame }, [frame])
        timer = window.setTimeout(fallback, 5000)
      } catch { fallback() }
    }
    try {
      if (!window.OffscreenCanvas || !window.createImageBitmap) { fallback(); return }
      worker = new Worker('/live-v1.js')
      worker.onerror = fallback
      worker.onmessage = ({ data }) => {
        clearTimeout(timer)
        if (expired) return
        if (data.unavailable) { fallback(); return }
        if (data.ready) { void next(); return }
        setLive({ boxes: data.boxes, status: 'active' })
        // Backpressure: schedule only after inference completes.
        timer = window.setTimeout(next, (navigator.hardwareConcurrency || 4) <= 4 ? 480 : 280)
      }
      worker.postMessage({ model: new URL(BASE + '/api/detector-v1.tflite', location.href).href })
      timer = window.setTimeout(fallback, 30000)
    } catch { fallback() }
    return stop
  }, [video, enabled])
  return live
}
