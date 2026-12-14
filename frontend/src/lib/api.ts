import type { ClassKey } from './classes'

export interface PredictResponse {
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

const BASE = import.meta.env.VITE_API_BASE ?? ''

async function post<T>(path: string, file: File | Blob, signal: AbortSignal, name = 'foto.jpg'): Promise<T> {
  const fd = new FormData()
  fd.append('file', file, file instanceof File ? file.name : name)
  let res: Response
  try {
    res = await fetch(`${BASE}${path}`, { method: 'POST', body: fd, signal })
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
  return res.json() as Promise<T>
}

export const predict = (file: File | Blob, signal: AbortSignal) => post<PredictResponse>('/api/predict', file, signal)
export const gradcam = (file: File | Blob, signal: AbortSignal) => post<GradcamResponse>('/api/gradcam', file, signal)

export const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_MB = 8

export function validateFile(f: File): string | null {
  if (!ACCEPTED.includes(f.type)) return 'Format tidak didukung. Gunakan JPG, PNG, atau WebP.'
  if (f.size > MAX_MB * 1024 * 1024) return `Ukuran file ${(f.size / 1048576).toFixed(1)} MB melebihi batas ${MAX_MB} MB.`
  if (f.size === 0) return 'File kosong. Pilih gambar lain.'
  return null
}
