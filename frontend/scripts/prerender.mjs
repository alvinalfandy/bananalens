// Sisipkan HTML beranda + preload font ke dist/index.html (dijalankan oleh `npm run build`).
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { render } from '../dist-ssr/entry-server.js'

const fonts = readdirSync('dist/assets')
  .filter((f) => /^(bricolage-grotesque-latin-wdth|dm-sans-latin-wght)-.*\.woff2$/.test(f))
  .map((f) => `<link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/${f}">`)

const html = readFileSync('dist/index.html', 'utf8')
if (!html.includes('<div id="root"></div>') || fonts.length !== 2) throw new Error('prerender: struktur dist tidak sesuai')
writeFileSync(
  'dist/index.html',
  html.replace('<div id="root"></div>', () => `<div id="root">${render()}</div>`).replace('</title>', () => `</title>\n    ${fonts.join('\n    ')}`),
)
rmSync('dist-ssr', { recursive: true, force: true })
console.log('prerender: beranda + preload font OK')
