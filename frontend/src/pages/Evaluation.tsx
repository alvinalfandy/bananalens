import { useState } from 'react'
import data from '../data/evaluation.json'
import { CLASS_META, CLASS_ORDER, type ClassKey } from '../lib/classes'

const nf = (v: number, d = 2) => v.toFixed(d).replace('.', ',')

function Tag({ children, tone = 'test' }: { children: React.ReactNode; tone?: 'val' | 'test' | 'extra' }) {
  const s = { val: 'bg-[#e4ecc8] text-[#33431a]', test: 'bg-jungle text-ivory', extra: 'bg-[#f3e3c8] text-[#5a3a14]' }[tone]
  return <span className={`mono inline-block px-2 py-1 text-[0.78rem] ${s}`}>{children}</span>
}

function Section({ id, title, tag, children, intro }: { id: string; title: string; tag?: React.ReactNode; intro?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="border-t border-ink/80 py-14 sm:py-20">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16">
        <div>
          <h2 id={`${id}-h`} className="text-[clamp(1.8rem,3.4vw,2.8rem)] leading-[1]" style={{ fontStretch: '84%' }}>
            {title}
          </h2>
          {tag && <div className="mt-4">{tag}</div>}
          {intro && <div className="mt-4 max-w-sm text-[1rem] leading-relaxed text-ink-2">{intro}</div>}
        </div>
        <div className="min-w-0">{children}</div>
      </div>
    </section>
  )
}

export default function Evaluation() {
  const t = data.final_test
  return (
    <main className="px-5 pb-24 pt-28 sm:px-8">
      <div className="mx-auto max-w-[1440px]">
        <header className="max-w-4xl pb-14">
          <h1 className="text-[clamp(2.4rem,6vw,5.4rem)] leading-[0.93]" style={{ fontStretch: '78%', fontWeight: 720 }}>
            Hasil pengujian model
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-ink-2">
            Hasil uji akhir: akurasi {nf(t.accuracy)}% dan macro F1-score {nf(t.macro_f1)}%. Rincian hasil per kelas dan varietas ada di bawah.
          </p>
          <p className="mono mt-5 text-[0.82rem] text-ink-2">
            Hasil validasi dan pengujian akhir ditampilkan terpisah.
          </p>
        </header>

        {/* ---- Ringkasan final test ---- */}
        <Section id="ringkasan" title="Hasil uji akhir" tag={<Tag>Final test · {t.total} gambar</Tag>} intro={<p>EfficientNet-B0 setelah fine-tuning, dievaluasi pada final test yang terpisah dari validation set.</p>}>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
            {[
              ['Akurasi', t.accuracy, `${t.correct} benar, ${t.wrong} salah`],
              ['Macro precision', t.macro_precision, 'Rata-rata ketepatan per kelas'],
              ['Macro recall', t.macro_recall, 'Rata-rata kelas yang berhasil ditemukan'],
              ['Macro F1-score', t.macro_f1, `Weighted F1: ${nf(t.weighted_f1)}%`],
            ].map(([l, v, d]) => (
              <div key={l as string}>
                <dd className="font-display text-[clamp(2.6rem,4.4vw,4rem)] leading-none" style={{ fontStretch: '82%', fontWeight: 700 }}>
                  {nf(v as number)}<span className="text-[0.5em] text-ink-2">%</span>
                </dd>
                <dt className="mt-2 font-semibold">{l}</dt>
                <p className="mt-0.5 text-sm text-ink-2">{d}</p>
              </div>
            ))}
          </dl>
          <p className="mt-10 max-w-xl text-[0.95rem] text-ink-2">
            Macro rata-rata memberi bobot sama pada setiap kelas. Weighted F1 memberi bobot sesuai jumlah gambar per kelas.
          </p>
        </Section>

        {/* ---- Confusion matrix ---- */}
        <Section id="confusion" title="Di mana model keliru" tag={<Tag>Final test · {t.total} gambar</Tag>} intro={<p>Baris adalah kelas sebenarnya, kolom adalah prediksi model. Kesalahan terbesar: 15 pisang terlalu matang dibaca sebagai matang.</p>}>
          <ConfusionMatrix />
        </Section>

        {/* ---- Classification report ---- */}
        <Section id="laporan" title="Laporan per kelas" tag={<Tag>Final test · {t.total} gambar</Tag>} intro={<p>Precision: dari semua prediksi kelas ini, berapa yang benar. Recall: dari semua gambar kelas ini, berapa yang ditemukan.</p>}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] border-collapse text-left">
              <caption className="sr-only">Classification report final test</caption>
              <thead>
                <tr className="border-b-2 border-ink text-sm">
                  <th scope="col" className="py-3 pr-4 font-semibold">Kelas</th>
                  {['Precision', 'Recall', 'F1-score', 'Jumlah gambar'].map((h) => (
                    <th key={h} scope="col" className="py-3 pl-4 text-right font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.classification_report.map((r) => {
                  const k = r.class as ClassKey
                  return (
                    <tr key={k} className="border-b border-line">
                      <th scope="row" className="py-3.5 pr-4 font-medium">
                        <span className="mr-2.5 inline-block size-3 rounded-full align-[-1px]" style={{ background: CLASS_META[k].color }} aria-hidden="true" />
                        {CLASS_META[k].id} <span className="mono text-[0.78rem] text-ink-2">{k}</span>
                      </th>
                      <td className="mono py-3.5 pl-4 text-right">{nf(r.precision)}%</td>
                      <td className="mono py-3.5 pl-4 text-right">{nf(r.recall)}%</td>
                      <td className="mono py-3.5 pl-4 text-right">{nf(r.f1)}%</td>
                      <td className="mono py-3.5 pl-4 text-right">{r.support}</td>
                    </tr>
                  )
                })}
                <tr className="border-t-2 border-ink font-semibold">
                  <th scope="row" className="py-3.5 pr-4">Macro rata-rata</th>
                  <td className="mono py-3.5 pl-4 text-right">{nf(t.macro_precision)}%</td>
                  <td className="mono py-3.5 pl-4 text-right">{nf(t.macro_recall)}%</td>
                  <td className="mono py-3.5 pl-4 text-right">{nf(t.macro_f1)}%</td>
                  <td className="mono py-3.5 pl-4 text-right">{t.total}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-5 max-w-xl text-[0.95rem] text-ink-2">
            Terlalu matang memiliki precision tertinggi (96,30%) tetapi recall terendah (76,47%): ketika model menyebut sebuah pisang terlalu matang ia hampir selalu benar, namun banyak pisang terlalu matang lolos dan dibaca sebagai matang.
          </p>
        </Section>

        {/* ---- Validation comparison ---- */}
        <Section id="validasi" title="Mengapa EfficientNet-B0" tag={<Tag tone="val">Validation set</Tag>} intro={<p>Dua arsitektur dibandingkan sebelum dan sesudah fine-tuning. Angka ini dari validation set, bukan dari final test, sehingga tidak sebanding langsung dengan akurasi uji di atas.</p>}>
          <BarList
            ariaLabel="Akurasi validasi per model"
            rows={data.validation_comparison.map((r) => ({ label: r.model, value: r.accuracy, strong: r.model === 'EfficientNet-B0 setelah fine-tuning', suffix: '%' }))}
          />
          <p className="mono mt-6 text-[0.82rem] text-ink-2">
            Checkpoint terbaik EfficientNet-B0: epoch {data.best_validation.epoch}, macro F1 validasi {nf(data.best_validation.macro_f1, 4)}. Sumbu dimulai dari 0%.
          </p>
        </Section>

        {/* ---- Per variety ---- */}
        <Section id="varietas" title="Hasil per varietas" tag={<Tag>Final test · {t.total} gambar</Tag>} intro={<p>Model memprediksi kematangan, bukan varietas. Tabel ini menunjukkan seberapa konsisten akurasinya pada tiap varietas.</p>}>
          <BarList
            ariaLabel="Akurasi uji per varietas"
            rows={[...data.by_variety].sort((a, b) => b.accuracy - a.accuracy).map((v) => ({ label: v.variety, value: v.accuracy, sub: `${v.correct} dari ${v.total}`, strong: v.variety === 'Raja', suffix: '%' }))}
            highlightNote="Varietas Raja paling sulit"
          />
          <p className="mt-6 max-w-xl text-[0.95rem] text-ink-2">
            Raja salah pada 15 dari 64 gambar uji. Data pada berkas yang diterima tidak menjelaskan penyebabnya, jadi hal ini perlu diselidiki lebih lanjut sebelum model dipakai untuk varietas tersebut.
          </p>
        </Section>

        {/* ---- Distribusi ---- */}
        <Section id="distribusi" title="Komposisi data uji" tag={<Tag>Final test · {t.total} gambar</Tag>} intro={<p>Distribusi seluruh dataset BananaID (data latih dan validasi) tidak tercantum pada berkas yang diterima, sehingga tidak ditampilkan di sini.</p>}>
          <div className="grid gap-10 md:grid-cols-2">
            <div>
              <h3 className="mb-3 text-lg" style={{ fontFamily: 'var(--font-sans)', letterSpacing: 0, fontWeight: 650 }}>Per kelas kematangan</h3>
              <BarList ariaLabel="Jumlah gambar uji per kelas" max={100} rows={data.classification_report.map((r) => ({ label: CLASS_META[r.class as ClassKey].id, value: r.support, color: CLASS_META[r.class as ClassKey].color }))} />
            </div>
            <div>
              <h3 className="mb-3 text-lg" style={{ fontFamily: 'var(--font-sans)', letterSpacing: 0, fontWeight: 650 }}>Per varietas</h3>
              <BarList ariaLabel="Jumlah gambar uji per varietas" max={100} rows={data.by_variety.map((v) => ({ label: v.variety, value: v.total }))} />
            </div>
          </div>
          <p className="mt-6 max-w-xl text-[0.95rem] text-ink-2">Kelas Matang paling banyak (96 gambar) dan Mentah paling sedikit (60). Ketidakseimbangan ini kecil, tetapi turut memengaruhi precision kelas Matang.</p>
        </Section>

        {/* ---- Transfer learning ---- */}
        <Section id="metode" title="Transfer learning dan fine-tuning" intro={<p>Cara model belajar dari data yang relatif sedikit.</p>}>
          <div className="grid gap-8 sm:grid-cols-2">
            <div className="border-t-2 border-jungle pt-4">
              <h3 className="text-xl">Transfer learning</h3>
              <p className="mt-2 text-ink-2">Model dimulai dari bobot yang sudah belajar mengenali tepi, tekstur, dan bentuk dari dataset gambar umum. Lapisan keluaran diganti dengan empat kelas kematangan, lalu dilatih pada BananaID.</p>
            </div>
            <div className="border-t-2 border-jungle pt-4">
              <h3 className="text-xl">Fine-tuning</h3>
              <p className="mt-2 text-ink-2">Pada tahap ini bobot pretrained ikut disesuaikan dengan data BananaID agar fitur lebih cocok dengan warna dan tekstur kulit pisang. Pada percobaan ini langkah tersebut menaikkan akurasi validasi EfficientNet-B0 dari 80,14% ke 85,96%.</p>
            </div>
          </div>
        </Section>

        {/* ---- Catatan model ---- */}
        <Section id="batas" title="Catatan model">
          <p className="max-w-2xl text-ink-2">
            Model mengenali empat tahap kematangan pisang berdasarkan tampilan foto. Pada data uji, kesalahan paling sering terjadi saat pisang terlalu matang diprediksi matang (15 dari 68 foto). Foto objek selain pisang tetap akan mendapat salah satu label; kemampuan menolaknya belum diuji. Skor confidence dan Grad-CAM membantu membaca hasil, tetapi bukan jaminan kebenaran atau penanda lokasi objek.
          </p>
        </Section>
      </div>
    </main>
  )
}

/* ----------------------------------------------------------- bar list */
function BarList({ rows, ariaLabel, max = 100, highlightNote }: { rows: { label: string; value: number; sub?: string; strong?: boolean; suffix?: string; color?: string }[]; ariaLabel: string; max?: number; highlightNote?: string }) {
  return (
    <div className="@container">
      <ul className="space-y-3.5" aria-label={ariaLabel}>
        {rows.map((r) => (
          <li key={r.label} className="grid grid-cols-[minmax(0,38%)_minmax(2.5rem,1fr)_4.75rem] @md:grid-cols-[minmax(0,11rem)_minmax(4rem,1fr)_6.5rem] items-center gap-3">
            <span className={`min-w-0 break-words text-[0.95rem] leading-tight ${r.strong ? 'font-bold' : ''}`}>{r.label}</span>
            <div className="relative h-6 bg-[#e2e8d6]">
              <div className="h-full" style={{ width: `${(r.value / max) * 100}%`, background: r.color ?? (r.strong ? '#102A1D' : '#7f9a86') }} />
            </div>
            <span className="mono text-right text-[0.92rem]">
              {r.suffix ? nf(r.value) + r.suffix : r.value}
              {r.sub && <span className="block text-[0.72rem] text-ink-2">{r.sub}</span>}
            </span>
          </li>
        ))}
      </ul>
      <div aria-hidden="true" className="mono mt-2 grid grid-cols-[minmax(0,38%)_minmax(2.5rem,1fr)_4.75rem] @md:grid-cols-[minmax(0,11rem)_minmax(4rem,1fr)_6.5rem] gap-3 text-[0.72rem] text-ink-2">
        <span />
        <span className="flex justify-between"><span>0</span><span>{max / 2}</span><span>{max}</span></span>
        <span />
      </div>
      {highlightNote && <span className="sr-only">{highlightNote}</span>}
    </div>
  )
}

/* ------------------------------------------------------ confusion matrix */
function ConfusionMatrix() {
  const m = data.confusion_matrix.rows_true_cols_pred
  const [view, setView] = useState<'count' | 'pct'>('count')
  const [sel, setSel] = useState<[number, number]>([3, 2])
  const rowSum = m.map((r) => r.reduce((a, b) => a + b, 0))
  const [i, j] = sel
  const ok = i === j

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 border border-ink/80 p-0.5" role="group" aria-label="Satuan matriks">
          {([['count', 'Jumlah gambar'], ['pct', 'Persen per baris']] as const).map(([v, l]) => (
            <button key={v} aria-pressed={view === v} onClick={() => setView(v)} className={`min-h-10 px-3 text-sm font-semibold ${view === v ? 'bg-jungle text-ivory' : 'hover:bg-line/60'}`}>{l}</button>
          ))}
        </div>
        <div className="flex items-center gap-4 text-sm">
          <span className="flex items-center gap-2"><i className="inline-block size-3.5 bg-jungle" /> Benar</span>
          <span className="flex items-center gap-2"><i className="inline-block size-3.5 bg-c-over" /> Salah</span>
        </div>
      </div>

      <div className="mt-6 overflow-x-auto">
        <div className="min-w-[30rem]">
          <p className="mono mb-2 pl-[7.5rem] text-center text-[0.8rem] text-ink-2">Prediksi model</p>
          <div className="grid grid-cols-[7.5rem_repeat(4,1fr)] gap-1.5">
            <span />
            {CLASS_ORDER.map((k) => (
              <span key={k} className="pb-1 text-center text-[0.85rem] font-semibold">{CLASS_META[k].id}</span>
            ))}
            {m.map((row, r) => (
              <Row key={r} r={r} row={row} rowSum={rowSum[r]} view={view} sel={sel} setSel={setSel} />
            ))}
          </div>
          <p className="mono mt-2 text-[0.8rem] text-ink-2">↑ Baris: kelas sebenarnya</p>
        </div>
      </div>

      <p className="mt-6 min-h-[3.2rem] max-w-xl border-l-4 pl-4 text-[1.02rem]" style={{ borderColor: ok ? '#102A1D' : '#95613D' }} aria-live="polite" data-testid="cm-readout">
        <strong>{m[i][j]} gambar</strong> {CLASS_META[CLASS_ORDER[i]].id} sebenarnya {ok ? 'diprediksi benar' : `diprediksi ${CLASS_META[CLASS_ORDER[j]].id}`}, yaitu {nf((m[i][j] / rowSum[i]) * 100, 1)}% dari {rowSum[i]} gambar {CLASS_META[CLASS_ORDER[i]].id}.
      </p>
    </div>
  )
}

function Row({ r, row, rowSum, view, sel, setSel }: { r: number; row: number[]; rowSum: number; view: 'count' | 'pct'; sel: [number, number]; setSel: (s: [number, number]) => void }) {
  return (
    <>
      <span className="flex items-center justify-end pr-2 text-right text-[0.85rem] font-semibold leading-tight">{CLASS_META[CLASS_ORDER[r]].id}</span>
      {row.map((v, c) => {
        const frac = v / rowSum
        const diag = r === c
        const a = diag ? 0.18 + frac * 0.82 : v === 0 ? 0.04 : 0.18 + Math.min(1, frac * 4) * 0.7
        const bg = diag ? `rgba(16,42,29,${a})` : v === 0 ? 'rgba(24,32,25,0.05)' : `rgba(149,97,61,${a})`
        const dark = diag ? a > 0.5 : a > 0.55
        const isSel = sel[0] === r && sel[1] === c
        return (
          <button
            key={c}
            onMouseEnter={() => setSel([r, c])}
            onFocus={() => setSel([r, c])}
            onClick={() => setSel([r, c])}
            aria-label={`Sebenarnya ${CLASS_META[CLASS_ORDER[r]].id}, diprediksi ${CLASS_META[CLASS_ORDER[c]].id}: ${v} gambar, ${nf(frac * 100, 1)} persen`}
            className="mono grid aspect-[1.25] place-items-center text-[clamp(1rem,2.6vw,1.6rem)] transition-transform duration-150"
            style={{ background: bg, color: dark ? '#fafbf6' : '#182019', outline: isSel ? '3px solid #182019' : 'none', outlineOffset: isSel ? 1 : 0, transform: isSel ? 'scale(1.03)' : 'none' }}
          >
            {view === 'count' ? v : `${nf(frac * 100, 1)}%`}
          </button>
        )
      })}
    </>
  )
}
