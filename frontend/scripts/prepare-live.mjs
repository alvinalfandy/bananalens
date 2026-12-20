// MediaPipe loads its WASM glue via importScripts inside a classic worker.
import { copyFile, mkdir, readdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import { createRequire } from 'node:module'
const entry = createRequire(import.meta.url).resolve('@mediapipe/tasks-vision')
const target = 'public/vision-v1'
await mkdir(target, { recursive: true })
await copyFile(entry, target+'/vision.js')
const wasm = dirname(entry)+'/wasm'
for (const file of await readdir(wasm)) {
  if (/\.(js|wasm)$/.test(file)) await copyFile(wasm+'/'+file, target+'/'+file)
}
