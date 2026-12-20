import { expect, test } from '@playwright/test'
import { openScanner } from './helpers'

test.describe('Kamera: izin diberikan (kamera palsu Chromium)', () => {
  test.use({ permissions: ['camera'] })

  test('ambil foto dari kamera lalu analisis', async ({ page }) => {
    await openScanner(page)
    await page.locator('button.btn-ghost', { hasText: 'Live Scan' }).click()
    const shutter = page.locator('button.btn-lime', { hasText: 'Ambil foto' })
    await expect(shutter).toBeEnabled({ timeout: 20_000 })
    await shutter.click()
    await expect(page.getByRole('button', { name: 'Mulai analisis' })).toBeVisible()
    const resp = page.waitForResponse((r) => r.url().endsWith('/api/analyze'))
    await page.getByRole('button', { name: 'Mulai analisis' }).click()
    expect((await resp).status()).toBe(200)
    // Kamera bawaan Chromium menampilkan pola uji.
    await expect(page.locator('#foto')).toHaveAttribute('data-phase', 'rejected')
    await expect(page.getByTestId('gradcam-overlay')).toHaveCount(0)
  })

  test('menutup kamera menghentikan semua track', async ({ page }) => {
    await page.addInitScript(() => {
      const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
      ;(window as any).__tracks = []
      navigator.mediaDevices.getUserMedia = async (c) => {
        const s = await orig(c)
        s.getTracks().forEach((t) => (window as any).__tracks.push(t))
        return s
      }
    })
    await openScanner(page)
    await page.locator('button.btn-ghost', { hasText: 'Live Scan' }).click()
    await expect(page.locator('button.btn-lime', { hasText: 'Ambil foto' })).toBeEnabled({ timeout: 20_000 })
    await page.getByRole('button', { name: 'Tutup kamera' }).click()
    const states = await page.evaluate(() => (window as any).__tracks.map((t: MediaStreamTrack) => t.readyState))
    expect(states.length).toBeGreaterThan(0)
    expect(states.every((s: string) => s === 'ended')).toBe(true)
  })
})

const errors: [string, string, RegExp][] = [
  ['NotAllowedError', 'izin ditolak', /Izin kamera ditolak/],
  ['NotFoundError', 'kamera tidak ada', /Kamera tidak ditemukan/],
  ['NotReadableError', 'kamera dipakai aplikasi lain', /sedang dipakai aplikasi lain/],
  ['AbortError', 'galat lain', /Kamera tidak dapat dibuka/],
]
test.describe('Kamera: penanganan izin dan galat', () => {
  for (const [name, label, re] of errors) {
    test(`${name} (${label}) menampilkan pesan dan jalur alternatif`, async ({ page }) => {
      await page.addInitScript((n) => {
        navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('x', n))
      }, name)
      await openScanner(page)
      await page.locator('button.btn-ghost', { hasText: 'Live Scan' }).click()
      await expect(page.getByRole('alert').filter({ hasText: re })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Pakai kamera perangkat' })).toBeVisible()
      await page.getByRole('button', { name: 'Kembali' }).click()
      await expect(page.getByText('Letakkan foto di sini')).toBeVisible()
    })
  }

  test('API kamera tidak tersedia', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true }))
    await openScanner(page)
    await page.locator('button.btn-ghost', { hasText: 'Live Scan' }).click()
    await expect(page.getByRole('alert')).toContainText(/kamera/i)
  })
})
