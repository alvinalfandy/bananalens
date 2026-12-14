import { expect, test } from '@playwright/test'
import { analyze, openScanner } from './helpers'

test.describe('reduced-motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('animasi CSS dimatikan dan landing tetap utuh', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' })
    await page.waitForTimeout(1500)
    const d = await page.evaluate(() => {
      const el = document.querySelector('.scanline') || document.body
      return { media: matchMedia('(prefers-reduced-motion: reduce)').matches, dur: getComputedStyle(el).animationDuration, trans: getComputedStyle(document.querySelector('.btn') || document.body).transitionDuration }
    })
    expect(d.media).toBe(true)
    expect(parseFloat(d.dur)).toBeLessThan(0.01)
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await page.screenshot({ path: 'e2e/shots/reduced-motion-landing.png' })
  })

  test('scanner penuh berfungsi dengan reduced-motion', async ({ page }) => {
    await openScanner(page)
    await analyze(page, 'render-stage2.jpg')
    await expect(page.getByTestId('gradcam-overlay')).toBeVisible()
  })

  test('scroll landing tidak memakai smooth scroll', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' })
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).not.toBe('smooth')
  })
})

test.describe('tanpa WebGL', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (type: string, ...a: any[]) {
        if (/webgl/i.test(type)) return null
        return (orig as any).call(this, type, ...a)
      } as any
    })
  })

  test('landing menampilkan poster statis, tanpa canvas dan tanpa galat', async ({ page }) => {
    const errs: string[] = []
    page.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 160)))
    page.on('pageerror', (e) => errs.push(e.message))
    await page.goto('/', { waitUntil: 'networkidle' })
    await page.waitForTimeout(1500)
    await expect(page.locator('canvas')).toHaveCount(0)
    const img = page.locator('img[src^="/fallback/banana-"]').first()
    await expect(img).toBeVisible()
    expect(await img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0)
    await page.screenshot({ path: 'e2e/shots/no-webgl-landing.png' })
    expect(errs).toEqual([])
  })

  test('scanner tetap berfungsi tanpa WebGL', async ({ page }) => {
    await openScanner(page)
    await analyze(page, 'render-stage1.jpg')
    await expect(page.getByTestId('gradcam-overlay')).toBeVisible()
  })
})

test('fokus keyboard terlihat dan urutan tab logis di Scanner', async ({ page }) => {
  await openScanner(page)
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  const f = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement
    const s = getComputedStyle(el)
    return { tag: el.tagName, outline: s.outlineStyle, w: parseFloat(s.outlineWidth), shadow: s.boxShadow }
  })
  expect(f.tag).not.toBe('BODY')
  expect(f.outline !== 'none' && f.w > 0 || f.shadow !== 'none').toBe(true)
})

test('semua gambar bermakna punya alt dan semua tombol punya nama', async ({ page }) => {
  for (const r of ['/', '/scanner', '/evaluasi', '/tentang']) {
    await page.goto(r, { waitUntil: 'networkidle' })
    const bad = await page.evaluate(() => {
      const imgs = [...document.images].filter((i) => !i.hasAttribute('alt')).length
      const btns = [...document.querySelectorAll('button')].filter((b) => !(b.textContent || '').trim() && !b.getAttribute('aria-label')).length
      return { imgs, btns }
    })
    expect(bad, r).toEqual({ imgs: 0, btns: 0 })
  }
})
