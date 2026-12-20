import { useEffect, useState } from 'react'
import data from '../data/evaluation.json'
import BotanicalBackdrop from '../components/BotanicalBackdrop'
import { Section, Tag } from '../components/eval/kit'
import { ClassPerformance, ConfusionMatrix, DotField, Distribution, ModelComparison, VarietyChart } from '../components/eval/Charts'
import { nf } from '../lib/format'
import { useInView } from '../lib/hooks'

const CHAPTERS = [
  ['ringkasan', 'Ringkasan'],
  ['titik', 'Data uji'],
  ['confusion', 'Matriks konfusi'],
  ['kelas', 'Per kelas'],
  ['validasi', 'Pemilihan model'],
  ['varietas', 'Varietas'],
  ['distribusi', 'Komposisi'],
  ['batas', 'Keterbatasan'],
] as const

function Percent({ value, className }: { value: number; className?: string }) {
  return (
    <span className={className}>
      {nf(value)}<span className="text-[0.5em] opacity-80">%</span>
    </span>
  )
}

function Ring({ value, run }: { value: number; run: boolean }) {
  const R = 86
  const C = 2 * Math.PI * R
  return (
    <svg viewBox="0 0 200 200" className="size-full -rotate-90" aria-hidden="true">
      <circle cx="100" cy="100" r={R} fill="none" stroke="rgba(250,251,246,0.1)" strokeWidth="10" />
      {Array.from({ length: 60 }, (_, i) => {
        const a = (i / 60) * Math.PI * 2
        return <line key={i} x1={100 + Math.cos(a) * 98} y1={100 + Math.sin(a) * 98} x2={100 + Math.cos(a) * 94.5} y2={100 + Math.sin(a) * 94.5} stroke="rgba(250,251,246,0.25)" strokeWidth="1" />
      })}
      <circle
        cx="100"
        cy="100"
        r={R}
        fill="none"
        stroke="#d4f478"
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={C}
        strokeDashoffset={run ? C * (1 - value / 100) : C}
        style={{ transition: 'stroke-dashoffset 1.6s cubic-bezier(0.16,1,0.3,1)', filter: 'drop-shadow(0 0 8px rgba(212,244,120,0.5))' }}
      />
    </svg>
  )
}

export default function Evaluation() {
  const t = data.final_test
  const [heroRef, heroSeen] = useInView<HTMLDivElement>(0.1)
  const [active, setActive] = useState<string>('ringkasan')

  // Penanda bab aktif pada navigasi sticky
  useEffect(() => {
    const els = CHAPTERS.map(([id]) => document.getElementById(id)).filter(Boolean) as HTMLElement[]
    const update = () => {
      const current = els.findLast(el => el.getBoundingClientRect().top <= 140)
      setActive(current?.id ?? 'ringkasan')
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  useEffect(() => {
    const link = document.querySelector<HTMLAnchorElement>(`nav a[href="#${active}"]`)
    const list = link?.closest('ul')
    if (list && link && list.scrollWidth > list.clientWidth) {
      list.scrollLeft = link.offsetLeft - (list.clientWidth - link.offsetWidth) / 2
    }
  }, [active])

  const tiles = [
    { l: 'Akurasi', v: t.accuracy, d: `${t.correct} benar, ${t.wrong} salah`, f: 'benar ÷ total gambar' },
    { l: 'Macro precision', v: t.macro_precision, d: 'Rata-rata ketepatan per kelas', f: 'dari prediksi kelas X, berapa yang benar' },
    { l: 'Macro recall', v: t.macro_recall, d: 'Rata-rata kelas yang berhasil ditemukan', f: 'dari gambar kelas X, berapa yang ditemukan' },
    { l: 'Macro F1-score', v: t.macro_f1, d: `Weighted F1: ${nf(t.weighted_f1)}%`, f: 'rata-rata skor F1 dari empat kelas' },
  ]

  return (
    <main className="paper-page">
      {/* ================= HERO ================= */}
      <div ref={heroRef} className="grain on-dark relative isolate overflow-hidden bg-jungle px-5 pb-20 pt-28 text-ivory sm:px-8 sm:pb-24 sm:pt-32">
        <div className="pointer-events-none absolute inset-0 -z-10 opacity-55" aria-hidden="true">
          <BotanicalBackdrop />
        </div>
        <div className="tech-grid pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />
        <div className="mx-auto grid max-w-[1440px] items-center gap-12 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
          <header>
            <p className="mono mb-4 text-sm text-lime">Evaluasi model</p>
            <h1 className="text-[clamp(2.3rem,5.4vw,4.7rem)] leading-[0.98]" style={{ fontStretch: '80%', fontWeight: 720 }}>
              Seberapa akurat <span className="text-lime">BananaLens?</span>
            </h1>
            <p className="mt-6 max-w-xl text-[1.08rem] leading-relaxed text-ivory/85">
              EfficientNet-B0 mengenali tahap kematangan dengan benar pada {t.correct} dari {t.total} foto uji. Angka ini hanya mengukur klasifikasi kematangan. Deteksi objek dan alur gabungan belum dievaluasi pada data uji ini.
            </p>
          </header>
          <figure className="relative mx-auto aspect-square w-[min(78vw,21rem)] lg:w-full lg:max-w-[22rem]" aria-label={`Akurasi uji ${nf(t.accuracy)} persen`}>
            <Ring value={t.accuracy} run={heroSeen} />
            <div className="absolute inset-0 grid place-content-center text-center">
              <Percent value={t.accuracy} className="font-display text-[clamp(3.2rem,8vw,4.6rem)] leading-none" />
              <span className="mt-2 text-[0.95rem] font-semibold">Akurasi uji</span>
              <span className="mono mt-1 text-[0.74rem] text-ivory/80">{t.correct} dari {t.total} gambar</span>
            </div>
          </figure>
        </div>
      </div>

      {/* ================= Navigasi bab ================= */}
      <nav aria-label="Bab halaman" className="sticky top-16 z-30 border-b border-ink/15 bg-paper/92 backdrop-blur-sm">
        <ul className="no-scrollbar mx-auto flex max-w-[1440px] gap-1 overflow-x-auto px-3 sm:px-6">
          {CHAPTERS.map(([id, l]) => (
            <li key={id} className="shrink-0">
              <a href={`#${id}`} aria-current={active === id ? 'true' : undefined} className={`relative block px-3 py-3.5 text-[0.88rem] font-medium transition-colors after:absolute after:inset-x-3 after:bottom-0 after:h-[2px] after:origin-left after:bg-jungle after:transition-transform ${active === id ? 'text-ink after:scale-x-100' : 'text-ink-2 after:scale-x-0 hover:text-ink'}`}>
                {l}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {/* ================= Ringkasan ================= */}
      <Section id="ringkasan" title="Hasil uji akhir" tag={<Tag>Uji akhir · {t.total} gambar</Tag>} intro={<p>EfficientNet-B0 setelah fine-tuning, dievaluasi pada uji akhir yang terpisah dari data validasi.</p>}>
        <MetricTiles tiles={tiles} />
        <p className="mt-10 max-w-xl text-[0.95rem] text-ink-2">Metrik makro memberi bobot yang sama pada setiap kelas. Weighted F1 memberi bobot sesuai jumlah gambar per kelas.</p>
      </Section>

      <Section id="titik" tint title="Setiap titik satu gambar" tag={<Tag>Uji akhir · {t.total} gambar</Tag>} intro={<p>Seluruh {t.total} gambar uji, dikelompokkan menurut kelas sebenarnya. Titik berongga adalah prediksi yang salah, dan warna cincinnya menunjukkan kelas yang diprediksi model.</p>}>
        <DotField />
      </Section>

      <Section id="confusion" title="Matriks konfusi" tag={<Tag>Uji akhir · {t.total} gambar</Tag>} intro={<p>Baris adalah kelas sebenarnya, kolom adalah prediksi model. Kesalahan terbesar: 15 pisang terlalu matang dibaca sebagai matang.</p>}>
        <ConfusionMatrix />
      </Section>

      <Section id="kelas" tint title="Performa per kelas" tag={<Tag>Uji akhir · {t.total} gambar</Tag>} intro={<p>Precision: dari semua prediksi kelas ini, berapa yang benar. Recall: dari semua gambar kelas ini, berapa yang ditemukan. F1 menyatukan keduanya.</p>}>
        <ClassPerformance />
        <p className="mt-8 max-w-xl text-[0.95rem] text-ink-2">
          Kelas terlalu matang memiliki precision tertinggi (96,30%) dan recall terendah (76,47%). Dari 68 foto pisang terlalu matang, 15 dikenali sebagai matang dan satu sebagai mentah.
        </p>
      </Section>

      <Section id="validasi" title="Mengapa EfficientNet-B0" tag={<Tag tone="val">Validasi</Tag>} intro={<p>Dua arsitektur dibandingkan sebelum dan sesudah fine-tuning. Angka ini dari data validasi, bukan dari uji akhir, sehingga tidak sebanding langsung dengan akurasi uji di atas.</p>}>
        <ModelComparison />
        <p className="mono mt-6 text-[0.82rem] text-ink-2">Checkpoint terbaik EfficientNet-B0: epoch {data.best_validation.epoch}, macro F1 validasi {nf(data.best_validation.macro_f1, 4)}.</p>
        <div className="mt-12 grid gap-8 sm:grid-cols-2">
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

      <Section id="varietas" tint title="Hasil per varietas" tag={<Tag>Uji akhir · {t.total} gambar</Tag>} intro={<p>Model memprediksi kematangan, bukan varietas. Grafik ini menunjukkan seberapa konsisten akurasinya pada tiap varietas.</p>}>
        <VarietyChart />
        <p className="mt-6 max-w-xl text-[0.95rem] text-ink-2">
          Akurasi terendah tercatat pada pisang Raja. Model keliru pada 15 dari 64 foto uji varietas ini.
        </p>
      </Section>

      <Section id="distribusi" title="Komposisi data uji" tag={<Tag>Uji akhir · {t.total} gambar</Tag>} intro={<p>Grafik mencakup {t.total} foto uji BananaID. Setiap warna mewakili satu kelas atau varietas.</p>}>
        <Distribution />
        <p className="mt-8 max-w-xl text-[0.95rem] text-ink-2">Kelas Matang paling banyak (96 gambar) dan Mentah paling sedikit (60).</p>
      </Section>

      <Section id="batas" title="Keterbatasan model">
        <ul className="grid max-w-3xl gap-x-10 gap-y-6 sm:grid-cols-2">
          {[
            ['Hanya empat kelas kematangan.', 'Model tidak menilai varietas, rasa, atau kualitas selain warna dan tekstur yang tampak.'],
            ['Validasi objek terpisah.', 'EfficientDet-Lite0 dapat keliru mengenali objek. Skor evaluasi di halaman ini hanya mencakup EfficientNet-B0.'],
            ['Terlalu matang sering terbaca matang.', 'Model mengenali 52 dari 68 foto kelas ini dengan benar (recall 76,47%).'],
            ['Varietas Raja kurang akurat.', 'Akurasi pada pisang Raja 76,56% dan pada Cavendish 96,43%.'],
            ['Data uji berukuran terbatas.', `${t.total} gambar dari dataset BananaID. Kondisi cahaya, kamera, dan latar yang berbeda dari dataset dapat menurunkan akurasi.`],
            ['Confidence bukan probabilitas kebenaran.', 'Skor softmax dapat tinggi pada prediksi yang salah, terutama pada gambar di luar sebaran data latih.'],
            ['Grad-CAM adalah penjelasan kasar.', 'Resolusi peta 7 × 7 diperbesar ke ukuran gambar, jadi batasnya tidak presisi.'],
          ].map(([h, d]) => (
            <li key={h} className="border-l-4 border-c-over pl-4">
              <p className="font-semibold">{h}</p>
              <p className="text-ink-2">{d}</p>
            </li>
          ))}
        </ul>
      </Section>
    </main>
  )
}

function MetricTiles({ tiles }: { tiles: { l: string; v: number; d: string; f: string }[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2">
      {tiles.map((x) => (
        <div key={x.l} className="group relative border-t-2 border-jungle pt-4">
          <dd className="font-display text-[clamp(2.8rem,5vw,4.2rem)] leading-none" style={{ fontStretch: '82%', fontWeight: 700 }}>
            <Percent value={x.v} />
          </dd>
          <dt className="mt-2 font-semibold">{x.l}</dt>
          <p className="mt-0.5 text-sm text-ink-2">{x.d}</p>
          <p className="mono mt-2 text-[0.74rem] text-ink-2/80">{x.f}</p>
        </div>
      ))}
    </dl>
  )
}
