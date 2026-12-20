import { useState } from 'react'
import { useInView } from '../../lib/hooks'
import data from '../../data/evaluation.json'
import { nf } from '../../lib/format'

/* ------------------------------------------------------------ alur kerja */
const NODES = [
  { t: 'Deteksi pisang', s: 'EfficientDet-Lite0' },
  { t: 'Ubah ukuran', s: '224 × 224 px, bilinear' },
  { t: 'Normalisasi ImageNet', s: 'mean dan std per kanal' },
  { t: 'EfficientNet-B0', s: 'fitur 1280 × 7 × 7' },
  { t: 'Softmax 4 kelas', s: 'skor per kelas' },
  { t: 'Hasil prediksi', s: 'kelas dan skor keyakinan' },
]

export function Workflow() {
  const [ref, seen] = useInView<HTMLDivElement>(0.25)
  return (
    <div ref={ref}>
      <ol className="grid gap-6 xl:grid-cols-6">
        {NODES.map((n, i) => {
          const core = i === 3
          return (
            <li key={n.t} className="relative flex xl:flex-col">
              <div
                className={`relative flex-1 border px-4 py-4 transition-all duration-700 xl:min-h-[7.5rem] ${core ? 'border-lime bg-jungle text-ivory' : 'border-ink/70 bg-ivory'}`}
                style={{ opacity: seen ? 1 : 0, transform: seen ? 'none' : 'translateY(10px)', transitionDelay: `${i * 110}ms` }}
              >
                {core && <div className="brackets text-lime" style={{ inset: -5 }} />}
                <p className="font-display text-[1.02rem] font-semibold leading-tight">{n.t}</p>
                <p className={`mono mt-1.5 text-[0.72rem] ${core ? 'text-ivory/65' : 'text-ink-2'}`}>{n.s}</p>
              </div>
              {i < NODES.length - 1 && (
                <svg aria-hidden="true" className="absolute z-10 max-xl:left-1/2 max-xl:top-full max-xl:rotate-90 max-xl:-translate-x-1/2 xl:left-full xl:top-1/2 xl:-translate-y-1/2" width="24" height="24" viewBox="0 0 24 24" style={{ margin: 0 }}>
                  <path className={seen ? 'flow' : ''} d="M3 12h16m-5-5 5 5-5 5" stroke="#102a1d" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </li>
          )
        })}
      </ol>
      <div className="mt-6 grid xl:grid-cols-6">
        <div className="relative xl:col-span-3 xl:col-start-4">
          <span aria-hidden="true" className="absolute -top-6 left-8 h-6 w-px bg-ink xl:left-[16.66%]" />
          <div className="border border-dashed border-ink/80 bg-[#e8efd3] px-4 py-3">
            <p className="font-display text-[1.02rem] font-semibold leading-tight">Grad-CAM</p>
            <p className="mono mt-1 text-[0.72rem] text-ink-2">dari lapisan features[8]</p>
          </div>
        </div>
      </div>
      <p className="mono mt-5 max-w-2xl text-[0.78rem] text-ink-2">Satu foto dikirim sekali. Setelah deteksi, server mengirim prediksi lalu peta Grad-CAM.</p>
    </div>
  )
}

/* ---------------------------------------------------------- arsitektur */
const BLOCKS = [
  { id: 'in', n: 'Input', op: 'Foto RGB', k: '—', c: 3, l: 1, r: '224 × 224', ft: 'masukan', h: 10 },
  { id: 'f0', n: 'Stem', op: 'Conv 3×3, stride 2', k: '3×3', c: 32, l: 1, r: '112 × 112', ft: 'features[0]', h: 22 },
  { id: 'f1', n: 'MBConv1', op: 'MBConv1 + squeeze-excitation', k: '3×3', c: 16, l: 1, r: '112 × 112', ft: 'features[1]', h: 16 },
  { id: 'f2', n: 'MBConv6', op: 'MBConv6 + squeeze-excitation', k: '3×3', c: 24, l: 2, r: '56 × 56', ft: 'features[2]', h: 26 },
  { id: 'f3', n: 'MBConv6', op: 'MBConv6 + squeeze-excitation', k: '5×5', c: 40, l: 2, r: '28 × 28', ft: 'features[3]', h: 36 },
  { id: 'f4', n: 'MBConv6', op: 'MBConv6 + squeeze-excitation', k: '3×3', c: 80, l: 3, r: '14 × 14', ft: 'features[4]', h: 50 },
  { id: 'f5', n: 'MBConv6', op: 'MBConv6 + squeeze-excitation', k: '5×5', c: 112, l: 3, r: '14 × 14', ft: 'features[5]', h: 60 },
  { id: 'f6', n: 'MBConv6', op: 'MBConv6 + squeeze-excitation', k: '5×5', c: 192, l: 4, r: '7 × 7', ft: 'features[6]', h: 76 },
  { id: 'f7', n: 'MBConv6', op: 'MBConv6 + squeeze-excitation', k: '3×3', c: 320, l: 1, r: '7 × 7', ft: 'features[7]', h: 92 },
  { id: 'f8', n: 'Conv 1×1', op: 'Conv 1×1 pembentuk fitur', k: '1×1', c: 1280, l: 1, r: '7 × 7', ft: 'features[8]', h: 120 },
  { id: 'out', n: 'Klasifikasi', op: 'Average pool, dropout 0,2, linear', k: '—', c: 4, l: 1, r: '4 kelas', ft: 'classifier', h: 28 },
]

export function ArchitectureDiagram() {
  const [sel, setSel] = useState('f8')
  const [ref, seen] = useInView<HTMLDivElement>(0.2)
  const b = BLOCKS.find((x) => x.id === sel)!
  return (
    <div ref={ref}>
      <div className="pb-2 pt-3">
        <ol className="flex items-end gap-0.5 sm:gap-1.5" aria-label="Blok EfficientNet-B0 dari masukan ke keluaran">
          {BLOCKS.map((x, i) => {
            const on = x.id === sel
            const cam = x.id === 'f8'
            return (
              <li key={x.id} className="relative flex min-w-0 flex-1 flex-col items-center justify-end" style={{ height: 168 }}>
                {cam && <span className="mono absolute -top-1 right-0 sm:left-1/2 sm:-translate-x-1/2 whitespace-nowrap text-[0.66rem] text-jungle">▼ Grad-CAM</span>}
                <button
                  onClick={() => setSel(x.id)}
                  onMouseEnter={() => setSel(x.id)}
                  aria-pressed={on}
                  aria-label={`${x.n}, ${x.ft}, ${x.c} kanal, keluaran ${x.r}`}
                  className={`relative w-full origin-bottom transition-[transform,background-color] duration-700 ease-out ${on ? 'bg-jungle' : cam ? 'bg-[#7fa05a] hover:bg-jungle-3' : 'bg-[#a8bb97] hover:bg-jungle-3'}`}
                  style={{ height: x.h, transform: seen ? 'scaleY(1)' : 'scaleY(0)', transitionDelay: `${i * 60}ms` }}
                >
                  {on && <span className="brackets text-lime" style={{ inset: -4, ['--s' as string]: '10px' }} aria-hidden="true" />}
                </button>
                <span className="mono mt-2 text-[0.65rem] sm:text-xs leading-tight text-ink-2">{x.id === 'in' ? 'in' : x.id === 'out' ? 'fc' : x.id}</span>
              </li>
            )
          })}
        </ol>
      </div>
      <div className="mt-5 grid gap-x-8 gap-y-2 border-t border-ink/70 pt-4 sm:grid-cols-[1fr_2fr]" aria-live="polite">
        <div>
          <p className="font-display text-2xl font-semibold">{b.n}</p>
          <p className="mono text-[0.78rem] text-ink-2">{b.ft}</p>
        </div>
        <dl className="mono grid grid-cols-2 gap-x-6 gap-y-1.5 text-[0.82rem] sm:grid-cols-4">
          {[
            ['Operasi', b.op],
            ['Kernel', b.k],
            ['Kanal keluaran', String(b.c)],
            ['Pengulangan', b.l > 1 ? `${b.l} blok` : '1 blok'],
            ['Resolusi keluaran', b.r],
          ].map(([k, v]) => (
            <div key={k} className={k === 'Operasi' ? 'col-span-2' : ''}>
              <dt className="text-ink-2">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="mono mt-4 text-[0.74rem] text-ink-2">Tinggi batang mewakili jumlah kanal secara kasar (bukan skala linear). Konfigurasi blok mengikuti Tan dan Le (2019).</p>
    </div>
  )
}

/* ----------------------------------------------------------- timeline */
const STEPS = [
  { t: 'Siapkan data', d: 'Dataset BananaID disiapkan dan dibagi menjadi data latih, validasi, dan uji.', m: null as null | [string, string][] },
  { t: 'Latih dua model', d: 'MobileNetV2 dan EfficientNet-B0 dilatih dengan transfer learning, lalu dibandingkan akurasi validasinya.', m: [['MobileNetV2', '77,05%'], ['EfficientNet-B0', '80,14%']] as [string, string][] },
  { t: 'Fine-tuning', d: 'Bobot kedua model disesuaikan dengan data BananaID. EfficientNet-B0 mencapai 85,96% akurasi validasi, MobileNetV2 83,22%.', m: [['MobileNetV2', '83,22%'], ['EfficientNet-B0', '85,96%']] as [string, string][] },
  { t: 'Pilih model akhir', d: 'EfficientNet-B0 dipilih sebagai model akhir. Checkpoint terbaik berasal dari epoch 10.', m: [['Epoch terbaik', String(data.best_validation.epoch)], ['Macro F1 validasi', nf(data.best_validation.macro_f1, 4)]] as [string, string][] },
  { t: 'Uji akhir', d: 'Model akhir dievaluasi sekali pada 296 gambar uji dengan akurasi 88,18%, macro F1 88,01%.', m: [['Akurasi uji', '88,18%'], ['Macro F1', '88,01%']] as [string, string][] },
]
const STEP_NOTE = ['Akurasi validasi pada langkah ini:', 'Akurasi validasi sebelum fine-tuning:', 'Akurasi validasi setelah fine-tuning:', 'Hasil pemilihan checkpoint:', 'Hasil pada uji akhir:']

export function Timeline() {
  const [i, setI] = useState(0)
  const s = STEPS[i]
  return (
    <div>
      <div className="relative">
        <div className="absolute left-0 right-0 top-[1.15rem] hidden h-px bg-ink/25 md:block" aria-hidden="true" />
        <div className="absolute left-0 top-[1.15rem] hidden h-[2px] bg-jungle transition-[width] duration-500 ease-out md:block" style={{ width: `${(i / (STEPS.length - 1)) * 100}%` }} aria-hidden="true" />
        <ol className="relative grid gap-2 md:grid-cols-5 md:gap-4" aria-label="Tahap eksperimen">
          {STEPS.map((x, n) => (
            <li key={x.t}>
              <button onClick={() => setI(n)} aria-current={n === i ? 'step' : undefined} className="group flex w-full items-center gap-3 text-left md:flex-col md:items-start md:gap-3">
                <span className={`relative grid size-9 shrink-0 place-items-center rounded-full border-2 font-mono text-[0.8rem] transition-colors duration-300 ${n <= i ? 'border-jungle bg-jungle text-ivory' : 'border-ink/40 bg-paper text-ink-2 group-hover:border-jungle'}`}>
                  {n === i && <span className="absolute -inset-1.5 rounded-full border border-jungle/40" aria-hidden="true" />}
                  {n + 1}
                </span>
                <span className={`text-[0.95rem] font-semibold leading-tight transition-colors ${n === i ? 'text-ink' : 'text-ink-2 group-hover:text-ink'}`}>{x.t}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <div className="mt-8 grid gap-6 border-t border-ink/70 pt-6 md:grid-cols-[1.4fr_1fr]" aria-live="polite">
        <p className="max-w-lg text-[1.08rem] leading-relaxed">{s.d}</p>
        {s.m && (
          <div>
            <p className="mono text-[0.76rem] text-ink-2">{STEP_NOTE[i]}</p>
            <dl className="mt-2 grid grid-cols-2 gap-4">
              {s.m.map(([k, v]) => (
                <div key={k}>
                  <dd className="font-display text-[2rem] leading-none" style={{ fontStretch: '82%', fontWeight: 700 }}>{v}</dd>
                  <dt className="mono mt-1 text-[0.76rem] text-ink-2">{k}</dt>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>

    </div>
  )
}
