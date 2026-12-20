import type { ClassKey } from './classes'

export interface PredictResponse {
  validation: { box: number[]; detection_ms: number; detector: string }
  label: ClassKey
  label_id: string
  confidence: number
  probabilities: Record<ClassKey, number>
  ranking: ClassKey[]
  inference_ms: number
  request_ms: number
  architecture: string
  input_size: [number, number]
  image: { width: number; height: number }
}

export interface GradcamResponse {
  target_class: ClassKey
  predicted_class: ClassKey
  target_probability: number
  target_layer: string
  heatmap_png_base64: string
  width: number
  height: number
  gradcam_ms: number
}

export class ApiFailure extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number,
  ) {
    super(message)
  }
}

export const BASE = import.meta.env.VITE_API_BASE ?? ''

type Event =
  | { type: 'detected'; data: PredictResponse['validation'] }
  | { type: 'prediction'; data: PredictResponse }
  | { type: 'gradcam'; data: GradcamResponse }
  | { type: 'error'; data: { code: string; message: string; status: number } }

export async function* scan(file: Blob, signal: AbortSignal): AsyncGenerator<Event> {
  const fd = new FormData()
  fd.append('file', file, file instanceof File ? file.name : 'foto.jpg')
  let res: Response
  try {
    res = await fetch(`${BASE}/api/analyze`, { method: 'POST', body: fd, signal })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new ApiFailure('network', 'Tidak dapat terhubung ke server. Periksa koneksi internet lalu coba lagi.', 0)
  }
  if (!res.ok) {
    let code = 'http_error'
    let msg = 'Permintaan gagal. Coba lagi.'
    try {
      const j = await res.json()
      code = j.error?.code ?? code
      msg = j.error?.message ?? msg
    } catch {
      /* body bukan JSON */
    }
    throw new ApiFailure(code, msg, res.status)
  }
  if (!res.body || !res.headers.get('content-type')?.includes('application/x-ndjson')) {
    throw new ApiFailure('protocol', 'Server belum mendukung pemeriksaan objek.', 502)
  }
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      for (const line of lines) {
        if (!line.trim()) continue
        const event: Event = JSON.parse(line)
        if (event.type === 'error') {
          const { code, message, status } = event.data
          throw new ApiFailure(code, message, status)
        }
        yield event
      }
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
}

export const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_MB = 8

export function validateFile(f: Blob): string | null {
  if (!ACCEPTED.includes(f.type)) return 'Format tidak didukung. Gunakan JPG, PNG, atau WebP.'
  if (f.size > MAX_MB * 1024 * 1024) return `Ukuran file ${(f.size / 1048576).toFixed(1)} MB melebihi batas ${MAX_MB} MB.`
  if (f.size === 0) return 'File kosong. Pilih gambar lain.'
  return null
}

export interface HealthResponse { status: string; model_loaded: boolean; detector_loaded: boolean; architecture: string; device: string }
export async function health(signal?: AbortSignal): Promise<HealthResponse> {
  const res = await fetch(`${BASE}/api/health`, { signal })
  if (!res.ok) throw new Error('health')
  return res.json() as Promise<HealthResponse>
}
