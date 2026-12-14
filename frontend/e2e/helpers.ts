import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, type Page } from '@playwright/test'

export const FX = (n: string) => path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', n)
export const CLASSES = ['Unripe', 'Half_Ripe', 'Ripe', 'Overripe'] as const

export async function openScanner(page: Page) {
  await page.goto('/scanner', { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { name: 'Pemindai kematangan' })).toBeVisible()
}

export async function upload(page: Page, fixture: string) {
  await page.setInputFiles('input[type=file][aria-label="Pilih berkas gambar"]', FX(fixture))
}

/** Unggah, analisis, dan kembalikan respons mentah /api/predict dan /api/gradcam. */
export async function analyze(page: Page, fixture: string) {
  await upload(page, fixture)
  const pPred = page.waitForResponse((r) => r.url().endsWith('/api/predict'))
  const pCam = page.waitForResponse((r) => r.url().endsWith('/api/gradcam'))
  await page.getByRole('button', { name: 'Mulai analisis' }).click()
  const [rp, rc] = await Promise.all([pPred, pCam])
  return { pred: await rp.json(), cam: await rc.json(), predStatus: rp.status(), camStatus: rc.status() }
}

export async function noOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
}
