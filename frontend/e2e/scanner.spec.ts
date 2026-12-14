import { expect, test } from '@playwright/test'
import { analyze, CLASSES, FX, openScanner, upload } from './helpers'

test.describe('Scanner: unggah, prediksi, Grad-CAM (model asli)', () => {
  for (const stage of [0, 1, 2, 3]) {
    test(`render-stage${stage}.jpg menghasilkan prediksi dan heatmap dari backend`, async ({ page }) => {
      await openScanner(page)
      const { pred, cam, predStatus, camStatus } = await analyze(page, `render-stage${stage}.jpg`)
      expect(predStatus).toBe(200)
      expect(camStatus).toBe(200)

      // Struktur respons model asli
      expect(Object.keys(pred.probabilities).sort()).toEqual([...CLASSES].sort())
      const sum = (Object.values(pred.probabilities) as number[]).reduce((a, b) => a + b, 0)
      expect(sum).toBeGreaterThan(0.999)
      expect(sum).toBeLessThan(1.001)
      expect(pred.ranking[0]).toBe(pred.label)
      expect(pred.confidence).toBeCloseTo(pred.probabilities[pred.label], 4)
      expect(cam.heatmap_png_base64.length).toBeGreaterThan(1000)

      // UI menampilkan nilai yang sama dengan respons API
      await expect(page.getByText('Prediksi tingkat kematangan')).toBeVisible()
      const list = page.getByRole('list', { name: 'Probabilitas setiap kelas' })
      await expect(list).toBeVisible()
      for (const [k, p] of Object.entries(pred.probabilities) as [string, number][]) {
        const txt = (p * 100).toFixed(2).replace('.', ',') + '%'
        await expect(list.getByText(txt, { exact: true }).first()).toBeVisible()
        void k
      }
      const overlay = page.getByTestId('gradcam-overlay')
      await expect(overlay).toBeVisible()
      await expect.poll(() => overlay.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true)
    })
  }

  test('prediksi berbeda untuk gambar berbeda (bukan nilai tetap)', async ({ page }) => {
    await openScanner(page)
    const a = await analyze(page, 'render-stage0.jpg')
    await page.getByRole('button', { name: 'Hapus gambar' }).click()
    const b = await analyze(page, 'render-stage3.jpg')
    expect(a.pred.probabilities).not.toEqual(b.pred.probabilities)
    expect(a.cam.heatmap_png_base64).not.toEqual(b.cam.heatmap_png_base64)
  })

  test('kontrol Grad-CAM: mode, heatmap, opasitas', async ({ page }) => {
    await openScanner(page)
    await analyze(page, 'render-stage2.jpg')
    const overlay = page.getByTestId('gradcam-overlay')
    await expect(overlay).toBeVisible()
    await page.getByRole('slider').fill('0.2')
    await expect(overlay).toHaveCSS('opacity', '0.2')
    await page.getByLabel('Tampilkan heatmap').uncheck()
    await expect(overlay).toHaveCount(0)
    await page.getByLabel('Tampilkan heatmap').check()
    await expect(overlay).toBeVisible()
    await page.getByRole('button', { name: 'Berdampingan' }).click()
    await expect(page.getByText('Foto asli', { exact: true })).toBeVisible()
    await expect(overlay).toBeVisible()
    await page.getByRole('button', { name: 'Overlay' }).click()
    await expect(page.getByRole('button', { name: 'Overlay' })).toHaveAttribute('aria-pressed', 'true')
  })

  test('unduh JSON dan PNG laporan', async ({ page }) => {
    await openScanner(page)
    await analyze(page, 'render-stage1.jpg')
    await expect(page.getByTestId('gradcam-overlay')).toBeVisible()
    const [dj] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Unduh data JSON' }).click()])
    expect(dj.suggestedFilename()).toMatch(/\.json$/)
    const [dp] = await Promise.all([page.waitForEvent('download', { timeout: 30_000 }), page.getByRole('button', { name: 'Unduh laporan PNG' }).click()])
    expect(dp.suggestedFilename()).toMatch(/\.png$/)
  })

  test('seret dan lepas (drag and drop) menerima gambar', async ({ page }) => {
    await openScanner(page)
    const buf = (await import('node:fs')).readFileSync(FX('render-stage2.jpg')).toString('base64')
    const dt = await page.evaluateHandle(async (b64) => {
      const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
      const d = new DataTransfer()
      d.items.add(new File([bin], 'drop.jpg', { type: 'image/jpeg' }))
      return d
    }, buf)
    await page.getByText('Letakkan foto di sini').dispatchEvent('drop', { dataTransfer: dt })
    await expect(page.getByRole('button', { name: 'Mulai analisis' })).toBeVisible()
  })
})

test.describe('Scanner: validasi dan error', () => {
  test('berkas bukan gambar ditolak di klien', async ({ page }) => {
    await openScanner(page)
    await upload(page, 'not-an-image.txt')
    await expect(page.getByText('Format tidak didukung')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Mulai analisis' })).toHaveCount(0)
  })

  test('berkas lebih dari 8 MB ditolak di klien', async ({ page }) => {
    await openScanner(page)
    await upload(page, 'toolarge.jpg')
    await expect(page.getByText(/melebihi batas 8 MB/)).toBeVisible()
  })

  test('JPG rusak: server menolak dengan pesan jelas dan bisa dicoba lagi', async ({ page }) => {
    await openScanner(page)
    await upload(page, 'corrupt.jpg')
    const resp = page.waitForResponse((r) => r.url().endsWith('/api/predict'))
    await page.getByRole('button', { name: 'Mulai analisis' }).click()
    expect((await resp).status()).toBe(422)
    await expect(page.getByRole('alert').filter({ hasText: 'Analisis gagal' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Coba lagi' })).toBeVisible()
  })

  test('jaringan terputus menampilkan pesan dan pemulihan berhasil', async ({ page }) => {
    await openScanner(page)
    await upload(page, 'render-stage2.jpg')
    await page.route('**/api/predict', (r) => r.abort('failed'))
    await page.getByRole('button', { name: 'Mulai analisis' }).click()
    await expect(page.getByText(/Tidak dapat terhubung ke server/).first()).toBeVisible()
    await page.unroute('**/api/predict')
    await page.getByRole('button', { name: 'Coba lagi' }).click()
    await expect(page.getByTestId('gradcam-overlay')).toBeVisible()
  })

  test('kegagalan Grad-CAM tidak menghapus hasil prediksi', async ({ page }) => {
    await openScanner(page)
    await upload(page, 'render-stage2.jpg')
    await page.route('**/api/gradcam', (r) => r.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: { code: 'server_busy', message: 'Server sedang sibuk. Coba lagi beberapa saat.' } }) }))
    await page.getByRole('button', { name: 'Mulai analisis' }).click()
    await expect(page.getByText('Prediksi tingkat kematangan')).toBeVisible()
    await expect(page.getByText('Server sedang sibuk')).toBeVisible()
  })
})
