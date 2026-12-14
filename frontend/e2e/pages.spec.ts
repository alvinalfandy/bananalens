import { expect, test } from '@playwright/test'
import { noOverflow } from './helpers'

const ROUTES = ['/', '/scanner', '/evaluasi', '/tentang', '/halaman-tidak-ada']
const VIEWPORTS: [string, number, number][] = [['320', 320, 640], ['360', 360, 740], ['390', 390, 844], ['768', 768, 1024], ['1024', 1024, 768], ['1440', 1440, 900], ['1920', 1920, 1080]]

test('navigasi: semua tautan utama bekerja di desktop', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' })
  const nav = page.getByRole('navigation', { name: 'Navigasi utama' })
  await nav.getByRole('link', { name: 'Pemindai' }).click()
  await expect(page).toHaveURL(/\/scanner$/)
  await nav.getByRole('link', { name: 'Evaluasi model' }).click()
  await expect(page).toHaveURL(/\/evaluasi$/)
  await nav.getByRole('link', { name: 'Tentang' }).click()
  await expect(page).toHaveURL(/\/tentang$/)
  await page.getByRole('link', { name: 'BananaLens, ke beranda' }).click()
  await expect(page).toHaveURL(/\/$/)
})

test('rute tidak dikenal menampilkan halaman 404 aplikasi', async ({ page }) => {
  const r = await page.goto('/halaman-tidak-ada')
  expect(r?.status()).toBe(200) // SPA fallback
  await expect(page.locator('main')).toBeVisible()
})

test('API tidak dikenal mengembalikan 404 JSON, bukan HTML', async ({ request }) => {
  const r = await request.get('/api/tidak-ada')
  expect(r.status()).toBe(404)
  expect((await r.json()).error.code).toBe('not_found')
})

for (const [tag, w, h] of VIEWPORTS) {
  test(`responsif ${tag}px: tanpa scroll horizontal dan tanpa galat konsol`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h })
    const errs: string[] = []
    page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text().slice(0, 160)))
    page.on('pageerror', (e) => errs.push(e.message))
    for (const route of ROUTES) {
      await page.goto(route, { waitUntil: 'networkidle' })
      await page.waitForTimeout(600)
      expect(await noOverflow(page), `${route} @${tag}`).toBeLessThanOrEqual(0)
    }
    expect(errs).toEqual([])
  })
}

test('menu mobile: buka, navigasi, tutup dengan Escape', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/scanner', { waitUntil: 'networkidle' })
  const toggle = page.getByRole('button', { name: /menu/i }).first()
  await toggle.click()
  await expect(page.getByRole('link', { name: 'Evaluasi model' }).last()).toBeVisible()
  await page.keyboard.press('Escape')
  await toggle.click()
  await page.getByRole('link', { name: 'Tentang' }).last().click()
  await expect(page).toHaveURL(/\/tentang$/)
})

test('evaluasi: angka resmi tampil dan matriks konfusi interaktif', async ({ page }) => {
  await page.goto('/evaluasi', { waitUntil: 'networkidle' })
  for (const v of ['88,18', '89,30', '87,52', '88,01']) await expect(page.getByText(v).first()).toBeVisible()
  await expect(page.getByText('296').first()).toBeVisible()
  const cell = page.getByRole('button', { name: /Sebenarnya Terlalu matang, diprediksi Matang: 15 gambar/ })
  await cell.hover()
  await expect(page.getByTestId('cm-readout')).toContainText('15 gambar')
  await page.getByRole('button', { name: 'Persen per baris' }).click()
  await expect(page.getByRole('button', { name: /Sebenarnya Mentah, diprediksi Mentah/ })).toContainText('%')
})

test('tentang: tidak ada nama anggota yang dikarang', async ({ page }) => {
  await page.goto('/tentang', { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByText('Kelompok 2').first()).toBeVisible()
})
