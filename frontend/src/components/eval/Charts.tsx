import { useState } from 'react'
import { useInView } from '../../lib/hooks'
import { CLASS_META, CLASS_ORDER } from '../../lib/classes'
import type { ClassKey } from '../../lib/classes'
import data from '../../data/evaluation.json'
import { nf } from '../../lib/format'
import { Axis, Segmented, Track, useTip } from './kit'

const M = data.confusion_matrix.rows_true_cols_pred
const ROW = M.map((r) => r.reduce((a, b) => a + b, 0))

/* ================================================= 296 titik data uji */
export function DotField() {
  const [ref, seen] = useInView<HTMLDivElement>(0.15)
  const [onlyWrong, setOnlyWrong] = useState(false)
  const tip = useTip()
  let n = 0
  return (
    <div ref={ref}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <ul className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[0.88rem]" aria-label="Legenda">
          <li className="flex items-center gap-2"><span className="size-3.5 rounded-full bg-ink-2" /> Prediksi benar</li>
          <li className="flex items-center gap-2"><span className="size-3.5 rounded-full border-[2.5px] border-ink-2" /> Prediksi salah, warna cincin = kelas yang diprediksi</li>
        </ul>
        <button
          aria-pressed={onlyWrong}
          onClick={() => setOnlyWrong((v) => !v)}
          className={`min-h-10 border border-ink/80 px-3 text-sm font-semibold transition-colors ${onlyWrong ? 'bg-jungle text-ivory' : 'hover:bg-line/60'}`}
        >
          Sorot yang salah
        </button>
      </div>
      <div ref={tip.ref} className="relative mt-8 grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4" aria-hidden="true">
        {CLASS_ORDER.map((k, i) => {
          const dots: { pred: number }[] = []
          M[i].forEach((c, j) => j === i && dots.push(...Array.from({ length: c }, () => ({ pred: j }))))
          M[i].forEach((c, j) => j !== i && dots.push(...Array.from({ length: c }, () => ({ pred: j }))))
          return (
            <div key={k}>
              <p className="flex items-center gap-2 text-[0.95rem] font-semibold">
                <span className="size-3 rounded-full" style={{ background: CLASS_META[k].color }} /> {CLASS_META[k].id}
              </p>
              <p className="mono text-[0.74rem] text-ink-2">{M[i][i]} dari {ROW[i]} benar</p>
              <div className="mt-3 grid grid-cols-8 gap-1.5 sm:gap-2">
                {dots.map((d, idx) => {
                  const ok = d.pred === i
                  const my = n++
                  const c = CLASS_META[CLASS_ORDER[d.pred]]
                  return (
                    <span
                      key={idx}
                      {...tip.on(<>{CLASS_META[k].id} <span className="text-ivory/60">→</span> {ok ? <strong>benar</strong> : <>diprediksi <strong>{c.id}</strong></>}</>)}
                      className={`aspect-square w-full rounded-full ${seen ? 'dot-in' : 'opacity-0'}`}
                      style={{
                        animationDelay: `${my * 5}ms`,
                        background: ok ? CLASS_META[k].color : 'transparent',
                        border: ok ? 'none' : `2.5px solid ${c.color}`,
                        opacity: onlyWrong && ok ? 0.12 : undefined,
                        transition: 'opacity 300ms',
                      }}
                    />
                  )
                })}
              </div>
            </div>
          )
        })}
        {tip.el}
      </div>
      <p className="sr-only">Ringkasan: {data.final_test.correct} dari {data.final_test.total} gambar uji diprediksi benar, {data.final_test.wrong} salah. Rincian ada pada matriks konfusi.</p>
    </div>
  )
}

/* ================================================ matriks konfusi */
export function ConfusionMatrix() {
  const [view, setView] = useState<'count' | 'pct'>('count')
  const [sel, setSel] = useState<[number, number]>([3, 2])
  const [i, j] = sel
  const ok = i === j
  const rep = data.classification_report
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented value={view} onChange={setView} label="Satuan matriks" options={[['count', 'Jumlah gambar'], ['pct', 'Persen per baris']]} />
        <div className="flex items-center gap-4 text-sm">
          <span className="flex items-center gap-2"><i className="inline-block size-3.5 bg-jungle" /> Benar</span>
          <span className="flex items-center gap-2"><i className="inline-block size-3.5 bg-c-over" /> Salah</span>
        </div>
      </div>

      <div className="mt-6 overflow-x-auto">
        <div className="min-w-0">
          <p className="mono mb-2 pl-[4.4rem] text-center text-[0.78rem] text-ink-2 sm:pl-[7.5rem]">Prediksi model</p>
          <div className="grid grid-cols-[4.3rem_repeat(4,minmax(0,1fr))] gap-1 sm:gap-1.5 sm:grid-cols-[6.5rem_repeat(4,1fr)_4rem] p-1">
            <span />
            {CLASS_ORDER.map((k, c) => (
              <span key={k} className={`pb-1 text-center text-[clamp(.62rem,2.9vw,.8rem)] font-semibold leading-tight transition-opacity sm:text-[0.85rem] ${c === j ? '' : 'text-ink-2'}`}>
                {CLASS_META[k].id}
              </span>
            ))}
            <span className="mono hidden sm:block pb-1 text-center text-[0.72rem] text-ink-2">Recall</span>
            {M.map((row, r) => (
              <Row key={r} r={r} row={row} view={view} sel={sel} setSel={setSel} recall={rep[r].recall} />
            ))}
            <span className="mono hidden sm:flex items-center justify-end pr-2 text-[0.72rem] text-ink-2">Precision</span>
            {rep.map((x, c) => (
              <span key={c} className={`mono hidden sm:block py-1 text-center text-[0.76rem] transition-opacity ${c === j ? 'font-semibold' : 'text-ink-2'}`}>{nf(x.precision)}%</span>
            ))}
            <span />
          </div>
          <p className="mono mt-2 text-[0.78rem] text-ink-2">Baris menunjukkan kelas sebenarnya. Pilih sel untuk melihat rinciannya.</p>
        </div>
      </div>

      <p className="mt-6 min-h-[3.2rem] max-w-xl border-l-4 pl-4 text-[1.02rem]" style={{ borderColor: ok ? '#102A1D' : '#95613D' }} aria-live="polite" data-testid="cm-readout">
        Dari {ROW[i]} foto pisang {CLASS_META[CLASS_ORDER[i]].id.toLowerCase()}, model {ok ? 'mengenali dengan benar' : 'mengelompokkan'} <strong>{M[i][j]} foto ({nf((M[i][j] / ROW[i]) * 100, 1)}%)</strong>{!ok && ` sebagai ${CLASS_META[CLASS_ORDER[j]].id.toLowerCase()}`}.
      </p>
    </div>
  )
}

function Row({ r, row, view, sel, setSel, recall }: { r: number; row: number[]; view: 'count' | 'pct'; sel: [number, number]; setSel: (s: [number, number]) => void; recall: number }) {
  const rowSum = ROW[r]
  return (
    <>
      <span className={`flex items-center justify-end pr-2 text-right text-[0.7rem] font-semibold leading-tight transition-opacity sm:text-[0.85rem] ${sel[0] === r ? '' : 'text-ink-2'}`}>{CLASS_META[CLASS_ORDER[r]].id}</span>
      {row.map((v, c) => {
        const frac = v / rowSum
        const diag = r === c
        const a = diag ? 0.18 + frac * 0.82 : v === 0 ? 0.04 : 0.16 + Math.min(1, frac * 4) * 0.48
        const bg = diag ? `rgba(16,42,29,${a})` : v === 0 ? 'rgba(24,32,25,0.05)' : `rgba(149,97,61,${a})`
        const dark = diag ? a > 0.5 : a > 0.8
        const isSel = sel[0] === r && sel[1] === c
        const inCross = sel[0] === r || sel[1] === c
        return (
          <button
            key={c}
            onMouseEnter={() => setSel([r, c])}
            onFocus={() => setSel([r, c])}
            onClick={() => setSel([r, c])}
            aria-label={`Sebenarnya ${CLASS_META[CLASS_ORDER[r]].id}, diprediksi ${CLASS_META[CLASS_ORDER[c]].id}: ${v} gambar, ${nf(frac * 100, 1)} persen`}
            className="mono grid aspect-[1.25] place-items-center min-h-11 text-[clamp(0.68rem,3.15vw,0.95rem)] sm:text-[clamp(.85rem,1.45vw,1.35rem)] transition-[transform,opacity] duration-150"
            style={{ background: bg, color: dark ? '#fafbf6' : '#182019', outline: isSel ? '3px solid #182019' : 'none', outlineOffset: isSel ? -1 : 0, transform: isSel ? 'scale(1.01)' : 'none', opacity: inCross ? 1 : 0.95 }}
          >
            {view === 'count' ? v : `${nf(frac * 100, 1)}%`}
          </button>
        )
      })}
      <span className={`mono hidden sm:grid place-items-center text-[0.76rem] transition-opacity ${sel[0] === r ? 'font-semibold' : 'text-ink-2'}`}>{nf(recall)}%</span>
    </>
  )
}

/* ========================================= performa per kelas (dumbbell) */
export function ClassPerformance() {
  const [zoom, setZoom] = useState(false)
  const [ref, seen] = useInView<HTMLDivElement>(0.2)
  const tip = useTip()
  const [min, max] = zoom ? [70, 100] : [0, 100]
  const ticks = zoom ? [70, 80, 90, 100] : [0, 25, 50, 75, 100]
  return (
    <div ref={ref}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[0.88rem]" aria-label="Legenda">
          <li className="flex items-center gap-2"><span className="size-4 rounded-full border-[2.5px] border-ink bg-paper" /> Precision</li>
          <li className="flex items-center gap-2"><span className="size-4 rounded-full bg-ink" /> Recall</li>
          <li className="flex items-center gap-2"><span className="h-4 w-[3px] bg-c-over" /> F1-score</li>
        </ul>
        <Segmented value={zoom ? 'z' : 'f'} onChange={(v) => setZoom(v === 'z')} label="Rentang sumbu" options={[['f', 'Sumbu 0–100%'], ['z', 'Perbesar 70–100%']]} />
      </div>
      <div ref={tip.ref} className="relative mt-6 pr-3">
        <ul className="space-y-1" aria-label="Precision, recall, dan F1 per kelas">
          {data.classification_report.map((r) => {
            const k = r.class as ClassKey
            return (
              <li key={k} className="grid grid-cols-[6.6rem_1fr] items-center gap-3 sm:grid-cols-[9rem_1fr]">
                <span className="text-[0.92rem] font-medium">
                  <span className="mr-2 inline-block size-3 rounded-full align-[-1px]" style={{ background: CLASS_META[k].color }} aria-hidden="true" />
                  {CLASS_META[k].id}
                </span>
                <Track
                  min={min}
                  max={max}
                  ticks={ticks}
                  on={tip.on}
                  run={seen}
                  points={[
                    { v: r.precision, kind: 'hollow', color: '#182019', name: `${CLASS_META[k].id}, precision` },
                    { v: r.recall, kind: 'solid', color: '#182019', name: `${CLASS_META[k].id}, recall` },
                    { v: r.f1, kind: 'tick', color: '#95613D', name: `${CLASS_META[k].id}, F1-score` },
                  ]}
                />
              </li>
            )
          })}
        </ul>
        <div className="grid grid-cols-[6.6rem_1fr] gap-3 sm:grid-cols-[9rem_1fr]">
          <span />
          <Axis min={min} max={max} ticks={ticks} />
        </div>
        {zoom && <p className="mono mt-3 text-[0.76rem] text-c-over">Sumbu diperbesar: dimulai dari 70%, bukan 0%. Selisih tampak lebih besar dari proporsinya.</p>}
        {tip.el}
      </div>
      <details className="mt-8 border-t border-ink/20 pt-4">
        <summary className="cursor-pointer text-[0.95rem] font-semibold">Lihat tabel angka</summary>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-[0.75rem] sm:text-[0.95rem]">
            <caption className="sr-only">Classification report final test</caption>
            <thead>
              <tr className="border-b-2 border-ink text-sm">
                <th scope="col" className="py-2.5 pr-4 font-semibold">Kelas</th>
                {['Precision', 'Recall', 'F1-score', 'Jumlah gambar'].map((h) => <th key={h} scope="col" className="py-2.5 pl-4 text-right font-semibold">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {data.classification_report.map((r) => (
                <tr key={r.class} className="border-b border-line">
                  <th scope="row" className="py-2.5 pr-4 font-medium">{CLASS_META[r.class as ClassKey].id}</th>
                  <td className="mono py-2.5 pl-4 text-right">{nf(r.precision)}%</td>
                  <td className="mono py-2.5 pl-4 text-right">{nf(r.recall)}%</td>
                  <td className="mono py-2.5 pl-4 text-right">{nf(r.f1)}%</td>
                  <td className="mono py-2.5 pl-4 text-right">{r.support}</td>
                </tr>
              ))}
              <tr className="border-t-2 border-ink font-semibold">
                <th scope="row" className="py-2.5 pr-4">Macro rata-rata</th>
                <td className="mono py-2.5 pl-4 text-right">{nf(data.final_test.macro_precision)}%</td>
                <td className="mono py-2.5 pl-4 text-right">{nf(data.final_test.macro_recall)}%</td>
                <td className="mono py-2.5 pl-4 text-right">{nf(data.final_test.macro_f1)}%</td>
                <td className="mono py-2.5 pl-4 text-right">{data.final_test.total}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}

/* ============================================ perbandingan model (validasi) */
export function ModelComparison() {
  const [zoom, setZoom] = useState(false)
  const [ref, seen] = useInView<HTMLDivElement>(0.2)
  const tip = useTip()
  const v = Object.fromEntries(data.validation_comparison.map((r) => [r.model, r.accuracy])) as Record<string, number>
  const rows = [
    { name: 'MobileNetV2', a: v['MobileNetV2 sebelum fine-tuning'], b: v['MobileNetV2 setelah fine-tuning'], best: false },
    { name: 'EfficientNet-B0', a: v['EfficientNet-B0 sebelum fine-tuning'], b: v['EfficientNet-B0 setelah fine-tuning'], best: true },
  ]
  const [min, max] = zoom ? [70, 90] : [0, 100]
  const ticks = zoom ? [70, 75, 80, 85, 90] : [0, 25, 50, 75, 100]
  return (
    <div ref={ref}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[0.88rem]" aria-label="Legenda">
          <li className="flex items-center gap-2"><span className="size-4 rounded-full border-[2.5px] border-ink-2 bg-paper" /> Sebelum fine-tuning</li>
          <li className="flex items-center gap-2"><span className="size-4 rounded-full bg-jungle" /> Setelah fine-tuning</li>
        </ul>
        <Segmented value={zoom ? 'z' : 'f'} onChange={(x) => setZoom(x === 'z')} label="Rentang sumbu" options={[['f', 'Sumbu 0–100%'], ['z', 'Perbesar 70–90%']]} />
      </div>
      <div ref={tip.ref} className="relative mt-6 pr-3">
        <ul className="space-y-4" aria-label="Akurasi validasi per model">
          {rows.map((r) => (
            <li key={r.name} className="grid grid-cols-[6.6rem_1fr] items-center gap-3 sm:grid-cols-[9rem_1fr]">
              <span className={`text-[0.95rem] ${r.best ? 'font-bold' : 'font-medium'}`}>{r.name}</span>
              <div>
                <Track
                  min={min}
                  max={max}
                  ticks={ticks}
                  on={tip.on}
                  run={seen}
                  points={[
                    { v: r.a, kind: 'hollow', color: '#4a5a4d', name: `${r.name} sebelum fine-tuning` },
                    { v: r.b, kind: 'solid', color: '#102A1D', name: `${r.name} setelah fine-tuning` },
                  ]}
                />
                <p className="mono text-[0.78rem] text-ink-2">
                  {nf(r.a)}% → <strong className="text-ink">{nf(r.b)}%</strong> <span className="text-[#3f6b2a]">(+{nf(r.b - r.a)} poin)</span>
                </p>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-2 grid grid-cols-[6.6rem_1fr] gap-3 sm:grid-cols-[9rem_1fr]">
          <span />
          <Axis min={min} max={max} ticks={ticks} />
        </div>
        {zoom && <p className="mono mt-3 text-[0.76rem] text-c-over">Sumbu diperbesar: dimulai dari 70%, bukan 0%.</p>}
        {tip.el}
      </div>
    </div>
  )
}

/* ================================================= varietas (benar/salah) */
export function VarietyChart() {
  const [ref, seen] = useInView<HTMLDivElement>(0.2)
  const tip = useTip()
  const rows = [...data.by_variety].sort((a, b) => b.accuracy - a.accuracy)
  const max = Math.max(...rows.map((r) => r.total))
  return (
    <div ref={ref}>
      <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[0.88rem]" aria-label="Legenda">
        <li className="flex items-center gap-2"><span className="size-3.5 bg-jungle" /> Benar</li>
        <li className="flex items-center gap-2"><span className="size-3.5 bg-c-over" /> Salah</li>
        <li className="mono text-ink-2">Panjang batang = jumlah gambar uji (skala mulai dari 0)</li>
      </ul>
      <div ref={tip.ref} className="relative mt-6 pr-3">
        <ul className="space-y-4" aria-label="Akurasi uji per varietas">
          {rows.map((r, i) => {
            const weak = r.variety === 'Raja'
            return (
              <li key={r.variety} className="grid grid-cols-[5.4rem_1fr_5.6rem] items-center gap-3 sm:grid-cols-[7rem_1fr_6.5rem]">
                <span className={`text-[0.95rem] ${weak ? 'font-bold' : 'font-medium'}`}>{r.variety}</span>
                <div
                  className="flex h-7 origin-left transition-transform duration-[900ms] ease-out"
                  style={{ width: `${(r.total / max) * 100}%`, transform: seen ? 'scaleX(1)' : 'scaleX(0)', transitionDelay: `${i * 90}ms` }}
                  {...tip.on(<><strong>{r.variety}</strong><br />{r.correct} benar, {r.wrong} salah dari {r.total} gambar<br />Akurasi {nf(r.accuracy)}%</>)}
                  tabIndex={0}
                  role="img"
                  aria-label={`${r.variety}: ${r.correct} benar dan ${r.wrong} salah dari ${r.total} gambar, akurasi ${nf(r.accuracy)} persen`}
                >
                  <span className="bg-jungle" style={{ width: `${(r.correct / r.total) * 100}%` }} />
                  <span className="flex-1 bg-c-over" />
                </div>
                <span className="mono text-right text-[0.9rem]">
                  {nf(r.accuracy)}%
                  <span className="block text-[0.72rem] text-ink-2">{r.correct} dari {r.total}</span>
                </span>
              </li>
            )
          })}
        </ul>
        {tip.el}
      </div>
    </div>
  )
}

/* ================================================== komposisi data uji */
function Composition({ label, parts }: { label: string; parts: { name: string; n: number; color: string }[] }) {
  const [ref, seen] = useInView<HTMLDivElement>(0.3)
  const tip = useTip()
  const total = parts.reduce((a, p) => a + p.n, 0)
  return (
    <div ref={ref}>
      <h3 className="mb-3 text-[1.05rem]" style={{ fontFamily: 'var(--font-sans)', letterSpacing: 0, fontWeight: 650 }}>{label}</h3>
      <div ref={tip.ref} className="relative">
        <div className="flex h-10 gap-0.5 overflow-hidden" role="list" aria-label={label}>
          {parts.map((p, i) => (
            <div
              key={p.name}
              role="listitem"
              tabIndex={0}
              aria-label={`${p.name}: ${p.n} gambar, ${nf((p.n / total) * 100, 1)} persen`}
              {...tip.on(<><strong>{p.name}</strong><br />{p.n} gambar ({nf((p.n / total) * 100, 1)}%)</>)}
              className="origin-left outline-offset-2 transition-[transform,filter] duration-[800ms] ease-out hover:brightness-110"
              style={{ flex: p.n, background: p.color, transform: seen ? 'scaleX(1)' : 'scaleX(0)', transitionDelay: `${i * 80}ms` }}
            />
          ))}
        </div>
        {tip.el}
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[0.88rem]">
        {parts.map((p) => (
          <li key={p.name} className="flex items-center gap-2">
            <span className="size-3 shrink-0" style={{ background: p.color }} />
            <span>{p.name}</span>
            <span className="mono ml-auto text-ink-2">{p.n}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Distribution() {
  const greens = ['#102A1D', '#234a38', '#438D46', '#7f9a86', '#a9bd9c']
  return (
    <div className="grid gap-10 md:grid-cols-2">
      <Composition label="Per kelas kematangan" parts={data.classification_report.map((r) => ({ name: CLASS_META[r.class as ClassKey].id, n: r.support, color: CLASS_META[r.class as ClassKey].color }))} />
      <Composition label="Per varietas" parts={data.by_variety.map((v, i) => ({ name: v.variety, n: v.total, color: greens[i % greens.length] }))} />
    </div>
  )
}
