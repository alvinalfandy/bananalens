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

/** Satu unggahan dengan hasil tiap tahap dalam format NDJSON. */
export async function analyze(page: Page, fixture: string) {
  await upload(page, fixture)
  const response = page.waitForResponse(r => r.url().endsWith('/api/analyze'))
  await page.getByRole('button', { name: 'Mulai analisis' }).click()
  const res = await response
  const events = (await res.text()).trim().split('\n').map(line => JSON.parse(line))
  expect(events.map(e => e.type)).toEqual(['detected', 'prediction', 'gradcam'])
  return { pred: events[1].data, cam: events[2].data, predStatus: res.status(), camStatus: res.status() }
}

export async function noOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
}
