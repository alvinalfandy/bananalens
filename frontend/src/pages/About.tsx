import { useRef, useState } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import Journey from '../components/about/Journey'
import BananaPlate from '../components/BananaPlate'
import { Link } from 'react-router-dom'
import { nf } from '../lib/format'
import data from '../data/evaluation.json'
import BotanicalBackdrop from '../components/BotanicalBackdrop'
import { ArchitectureDiagram, Timeline, Workflow } from '../components/about/Diagrams'
import { Segmented } from '../components/eval/kit'
import { CLASS_META, CLASS_ORDER } from '../lib/classes'
import type { ClassKey } from '../lib/classes'

const REFS = [
  { t: 'Tan, M. dan Le, Q. V. (2019). EfficientNet: Rethinking Model Scaling for Convolutional Neural Networks. Proceedings of ICML.', u: 'https://arxiv.org/abs/1905.11946' },
  { t: 'Sandler, M., Howard, A., Zhu, M., Zhmoginov, A., dan Chen, L.-C. (2018). MobileNetV2: Inverted Residuals and Linear Bottlenecks. Proceedings of CVPR.', u: 'https://arxiv.org/abs/1801.04381' },
  { t: 'Selvaraju, R. R., Cogswell, M., Das, A., Vedantam, R., Parikh, D., dan Batra, D. (2017). Grad-CAM: Visual Explanations from Deep Networks via Gradient-based Localization. Proceedings of ICCV.', u: 'https://arxiv.org/abs/1610.02391' },
  { t: 'Paszke, A. dkk. (2019). PyTorch: An Imperative Style, High-Performance Deep Learning Library. Advances in NeurIPS.', u: 'https://arxiv.org/abs/1912.01703' },
]

function Chapter({ id, title, children, tint, wide }: { id: string; title: string; children: React.ReactNode; tint?: boolean; wide?: boolean }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className={`${tint ? 'bg-ivory' : ''} px-5 py-16 sm:px-8 sm:py-24`}>
      <div className={`mx-auto grid max-w-[1440px] gap-8 ${wide ? '' : 'lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16'}`}>
        <h2 id={`${id}-h`} className="text-[clamp(1.8rem,3.2vw,2.7rem)] leading-[1] lg:self-start" style={{ fontStretch: '84%' }}>
          {title}
        </h2>
        <div className="min-w-0">{children}</div>
      </div>
    </section>
  )
}

/* Piringan ilustrasi: pisang 3D proyek (latar transparan), parallax halus */
function Plate() {
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const shifts = [useTransform(scrollYProgress, [0, 1], [10, -10]), useTransform(scrollYProgress, [0, 1], [16, -16]), useTransform(scrollYProgress, [0, 1], [12, -12]), useTransform(scrollYProgress, [0, 1], [15, -15])]
  const still = useReducedMotion()
  return (
    <div ref={ref} className="mx-auto mt-10 max-w-[1440px] sm:mt-16">
      <ul className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6" aria-label="Empat tahap kematangan, ilustrasi 3D">
        {CLASS_ORDER.map((k, i) => (
          <li key={k}>
            <motion.div style={{ y: still ? 0 : shifts[i] }} className="relative">
              <div aria-hidden="true" className="absolute inset-x-[8%] top-1/2 aspect-square -translate-y-1/2 rounded-full opacity-[0.28] blur-2xl" style={{ background: CLASS_META[k].color }} />
              <BananaPlate stage={i} className="relative mx-auto w-full max-w-[17rem]" />
            </motion.div>
            <p className="mt-3 flex items-center gap-2 text-[0.95rem] font-semibold">
              <span className="size-2.5 rounded-full" style={{ background: CLASS_META[k].color }} />
              {CLASS_META[k].id}
            </p>
            <p className="mt-0.5 max-w-[16rem] text-[0.85rem] leading-snug text-ivory/80">{CLASS_META[k].cue}</p>
          </li>
        ))}
      </ul>
      <div className="mt-10 flex flex-wrap items-center gap-5">
        <Journey />
        <p className="text-sm text-ivory/80">Ilustrasi empat tahap kematangan.</p>
      </div>
    </div>
  )
}

export default function About() {
  const [tab, setTab] = useState<'tl' | 'ft' | 'gc'>('tl')
  const tabs = {
    tl: ['Transfer learning', 'Model menggunakan bobot dari pelatihan sebelumnya untuk mengenali pola dasar seperti tepi, tekstur, dan bentuk. Lapisan keluaran disesuaikan untuk empat kelas kematangan.'],
    ft: ['Fine-tuning', 'Bobot model disesuaikan dengan foto dari BananaID. Model pada epoch ke-10 dipilih karena meraih macro F1 tertinggi pada data validasi, yaitu 0,8583.'],
    gc: ['Grad-CAM', 'Grad-CAM menggunakan gradien skor kelas untuk memberi bobot pada peta fitur lapisan konvolusi terakhir. Area terang menunjukkan bagian gambar yang paling memengaruhi skor. Batas objek tidak dapat ditentukan dari peta ini.'],
  } as const
  const tm = data.by_variety

  return (
    <main className="paper-page">
      {/* ================= HERO ================= */}
      <div className="grain on-dark relative isolate overflow-hidden bg-jungle px-5 pb-12 pt-24 text-ivory sm:px-8 sm:pb-16 sm:pt-32">
        <div className="pointer-events-none absolute inset-0 -z-10 opacity-60" aria-hidden="true">
          <BotanicalBackdrop />
        </div>
        <div className="tech-grid pointer-events-none absolute inset-0 -z-10 opacity-70" aria-hidden="true" />
        <div className="mx-auto grid max-w-[1440px] items-end gap-12 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]">
          <header>
            <p className="mono mb-4 text-sm text-lime">Tentang BananaLens</p>
            <h1 className="text-[clamp(2.2rem,5vw,4.4rem)] leading-[0.95]" style={{ fontStretch: '80%', fontWeight: 720 }}>
              Cara BananaLens membaca <span className="text-lime">kematangan pisang</span>
            </h1>
            <p className="mt-6 max-w-xl text-[1.08rem] leading-relaxed text-ivory/80">
              BananaLens menilai warna dan tekstur kulit dari foto. Grad-CAM menyorot bagian gambar yang memengaruhi prediksi.
            </p>
          </header>
          <aside aria-label="Ringkasan model" className="relative border-l-2 border-lime pl-6 lg:ml-auto">
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-base">
              <dt className="text-ivory/75">Model</dt><dd>EfficientNet-B0</dd>
              <dt className="text-ivory/75">Dataset</dt><dd>BananaID</dd>
              <dt className="text-ivory/75">Ukuran input</dt><dd>224 × 224 px</dd>
              <dt className="text-ivory/75">Akurasi klasifikasi</dt><dd>{nf(data.final_test.accuracy)}%</dd>
            </dl>
            <Link className="mt-5 inline-block font-semibold text-lime underline underline-offset-4" to="/evaluasi">Lihat evaluasi model</Link>
          </aside>
        </div>
        <Plate />
      </div>

      <Chapter id="produk" title="Dari foto ke prediksi" tint>
        <div className="max-w-2xl space-y-4 text-[1.06rem] leading-relaxed">
          <p>Ambil foto satu pisang atau pilih gambar dari perangkat. EfficientDet-Lite0 memeriksa keberadaan pisang terlebih dahulu. Jika satu pisang terlihat jelas, EfficientNet-B0 menilai seluruh foto. Hasilnya mencakup prediksi kematangan, skor untuk setiap kelas, dan peta Grad-CAM.</p>
          <p>Live Scan memeriksa pratinjau di browser jika didukung. Foto yang Anda kirim diproses sementara dan tidak diarsipkan di server. Jika Anda memilih Simpan, gambar kecil dan hasil prediksi disimpan di browser ini.</p>
          <p>Warna kulit bisa berbeda antarvarietas. Cahaya dan latar foto juga dapat memengaruhi hasil. Model hanya menilai tampilan buah.</p>
          <Link to="/scanner" className="btn btn-ink">Buka pemindai</Link>
        </div>
      </Chapter>

      {/* ================= Dataset ================= */}
      <Chapter id="dataset" title="Dataset BananaID">
        <div className="max-w-[44rem] space-y-4 text-[1.05rem] leading-[1.7]">
          <p>BananaID mencakup foto pisang Ambon, Cavendish, Mas, Raja, dan Saba. Setiap foto diberi satu dari empat label kematangan.</p>
        </div>
        <div className="mt-10 grid gap-8">
          <div>
            <p className="mono text-[0.78rem] text-ink-2">Lima varietas pada data uji</p>
            <ul className="mt-3 grid grid-cols-3 gap-1.5 sm:grid-cols-5">
              {tm.map((v) => (
                <li key={v.variety} className="group border border-ink/70 bg-ivory p-2.5 transition-colors hover:bg-jungle hover:text-ivory sm:p-3">
                  <p className="font-display text-[1.5rem] leading-none sm:text-[1.9rem]" style={{ fontStretch: '82%', fontWeight: 700 }}>{v.total}</p>
                  <p className="mt-2 break-words text-[0.74rem] font-semibold leading-tight sm:text-[0.86rem]">{v.variety}</p>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="mono text-[0.78rem] text-ink-2">Empat kelas pada data uji</p>
            <ul className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {data.classification_report.map((r) => (
                <li key={r.class} className="p-2.5 sm:p-3" style={{ background: CLASS_META[r.class as ClassKey].color, color: CLASS_META[r.class as ClassKey].ink }}>
                  <p className="font-display text-[1.5rem] leading-none sm:text-[1.9rem]" style={{ fontStretch: '82%', fontWeight: 700 }}>{r.support}</p>
                  <p className="mt-2 text-[0.74rem] font-semibold leading-tight sm:text-[0.86rem]">{CLASS_META[r.class as ClassKey].id}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="mt-8 max-w-[44rem] text-[1.02rem] leading-[1.7] text-ink-2">
          Kedua tampilan merangkum {data.final_test.total} gambar uji yang sama.
        </p>
      </Chapter>

      {/* ================= Metode ================= */}
      <Chapter id="metode" title="Metode deep learning" tint>
        <Segmented value={tab} onChange={setTab} label="Konsep metode" options={[['tl', 'Transfer learning'], ['ft', 'Fine-tuning'], ['gc', 'Grad-CAM']]} />
        <div className="mt-6 max-w-[44rem]" aria-live="polite">
          <h3 className="text-[1.6rem]">{tabs[tab][0]}</h3>
          <p className="mt-3 text-[1.05rem] leading-[1.7]">{tabs[tab][1]}</p>
        </div>
      </Chapter>

      {/* ================= Arsitektur ================= */}
      <Chapter id="arsitektur" title="Arsitektur EfficientNet-B0">
        <p className="max-w-[44rem] text-[1.05rem] leading-[1.7]">
          EfficientNet-B0 adalah jaringan konvolusi yang dibangun dari blok MBConv dengan squeeze-and-excitation. Keluarga EfficientNet menskalakan kedalaman, lebar, dan resolusi secara bersamaan melalui compound scaling.
        </p>
        <div className="mt-10">
          <ArchitectureDiagram />
        </div>
        <dl className="mono mt-10 grid max-w-xl grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-x-3 gap-y-2 border-y border-line py-4 text-[0.92rem]">
          <dt className="text-ink-2">Input</dt><dd>224 × 224 × 3 (RGB)</dd>
          <dt className="text-ink-2">Total parameter</dt><dd>4.012.672</dd>
          <dt className="text-ink-2">Keluaran</dt><dd>4 kelas (softmax)</dd>
          <dt className="text-ink-2">Dropout classifier</dt><dd>0,2</dd>
          <dt className="text-ink-2">Lapisan Grad-CAM</dt><dd>features[8], 1280 × 7 × 7</dd>
        </dl>
      </Chapter>

      {/* ================= Alur ================= */}
      <Chapter id="alur" title="Alur kerja sistem" tint wide>
        <Workflow />
      </Chapter>

      {/* ================= Eksperimen ================= */}
      <Chapter id="eksperimen" title="Metodologi eksperimen" wide>
        <Timeline />
      </Chapter>

      {/* ================= Batas & referensi ================= */}
      <Chapter id="batas" title="Keterbatasan" tint>
        <ul className="grid max-w-3xl gap-x-10 gap-y-5 sm:grid-cols-2">
          {[
            'Detektor dapat melewatkan pisang atau menyatukan buah yang saling menutupi. Akurasi uji 88,18% hanya mengukur klasifikasi kematangan.',
            'Akurasi varietas Raja (76,56%) dan recall kelas Terlalu matang (76,47%) masih rendah.',
            'Hasil pada perangkat dan kondisi pencahayaan lain dapat berbeda.',
            'Kematangan di sini adalah label visual, bukan pengukuran kadar gula atau kekerasan.',
          ].map((t) => (
            <li key={t} className="border-l-4 border-c-over pl-4 text-[1.02rem]">{t}</li>
          ))}
        </ul>
      </Chapter>

      <Chapter id="referensi" title="Referensi">
        <ul className="space-y-3 text-[0.98rem]">
          {REFS.map((r) => (
            <li key={r.u} className="-indent-5 pl-5">
              {r.t}{' '}
              <a href={r.u} target="_blank" rel="noreferrer noopener" className="mono break-all text-[0.85rem] text-jungle underline underline-offset-2">{r.u}</a>
            </li>
          ))}
        </ul>

      </Chapter>
    </main>
  )
}
