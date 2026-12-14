import { defineConfig, devices } from '@playwright/test'

// Server uji = backend FastAPI yang menyajikan frontend/dist (satu origin, seperti produksi).
// Jalankan `npm run build` sebelum tes. Atur PY=/jalur/ke/python bila perlu.
const PY = process.env.PY || 'python'
const PORT = Number(process.env.E2E_PORT || 8000)

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['json', { outputFile: 'e2e/results.json' }]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    ...devices['Desktop Chrome'],
    viewport: { width: 1440, height: 900 },
    launchOptions: {
      args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    },
    trace: 'off',
  },
  webServer: {
    command: `${PY} -m uvicorn app.main:app --port ${PORT}`,
    cwd: '../backend',
    url: `http://127.0.0.1:${PORT}/api/health`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
})
