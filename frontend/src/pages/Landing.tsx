import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Camera, Eye, Scan } from '@phosphor-icons/react'
import BotanicalBackdrop from '../components/BotanicalBackdrop'
import evalData from '../data/evaluation.json'
import { CLASS_META, CLASS_ORDER } from '../lib/classes'

const loadScene = () => import('../components/BananaScene')
const BananaScene = lazy(loadScene)

/** Peta posisi scroll (0..1) → tahap warna ilustrasi (0..1). Murni ilustrasi, bukan keluaran model. */
const ANCHORS: [number, number][] = [
  [0, 0.05],
  [0.17, 0.08],
  [0.42, 0.3],
  [0.62, 0.54],
  [0.82, 0.74],
  [1, 1],
]
function ripenessAt(p: number) {
  for (let i = 0; i < ANCHORS.length - 1; i++) {
    const [p0, r0] = ANCHORS[i]
    const [p1, r1] = ANCHORS[i + 1]
    if (p <= p1) return r0 + ((p - p0) / (p1 - p0)) * (r1 - r0)
  }
  return 1
}
const STAGE_EDGES = [0.17, 0.42, 0.62, 0.82] // hero | mentah | setengah | matang | terlalu matang
const stageAt = (p: number) => STAGE_EDGES.filter((e) => p >= e).length // 0..4

function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    const gl = c.getContext('webgl2') || c.getContext('webgl')
    gl?.getExtension('WEBGL_lose_context')?.loseContext() // lepaskan konteks uji
    return !!gl
  } catch {
    return false
  }
}

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const STORY = [
  { key: 'Unripe', body: 'Kulit hijau pekat, keras saat ditekan, belum berbau manis.' },
  { key: 'Half_Ripe', body: 'Hijau mulai memudar ke kuning. Daging masih padat dan sedikit sepat.' },
  { key: 'Ripe', body: 'Kuning merata dan harum. Tekstur lembut, rasa manis seimbang.' },
  { key: 'Overripe', body: 'Bintik cokelat meluas, kulit gelap dan lunak. Manis pekat, cepat rusak.' },
] as const

export default function Landing() {
  const storyRef = useRef<HTMLDivElement>(null)
  const stickyRef = useRef<HTMLDivElement>(null)
  const hudRef = useRef<HTMLDivElement>(null)
  const headRef = useRef<HTMLDivElement>(null)
  const progress = useRef(ANCHORS[0][1])
  const [stage, setStage] = useState(0)
  const [still, setStill] = useState(false)
  const [sceneReady, setSceneReady] = useState(false)
  const [mountScene, setMountScene] = useState(false)
  const [active, setActive] = useState(true)
  const onSceneReady = useCallback(() => setSceneReady(true), [])

  // Urutan: teks + poster tampil dulu, lalu unduh 3D, lalu inisialisasi setelah animasi masuk selesai.
  useEffect(() => {
    setStill(reduced())
    let timer = 0
    let idle = 0
    const ric = typeof window.requestIdleCallback === 'function'
    const raf = requestAnimationFrame(() => {
      if (!hasWebGL()) return
      void loadScene()
      timer = window.setTimeout(() => {
        if (ric) idle = window.requestIdleCallback(() => setMountScene(true), { timeout: 600 })
        else setMountScene(true)
      }, 550)
    })
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(timer)
      if (ric) window.cancelIdleCallback(idle)
    }
  }, [])

  // Jeda render 3D saat hero di luar layar
  useEffect(() => {
    const el = storyRef.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { rootMargin: '10% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // GSAP ScrollTrigger dimuat setelah paint pertama; animasi masuk hero memakai CSS (styles.css).
  useEffect(() => {
    let cancelled = false
    let revert: (() => void) | undefined
    void Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([{ default: gsap }, { ScrollTrigger }]) => {
      if (cancelled) return
      gsap.registerPlugin(ScrollTrigger)
      const ctx = gsap.context(() => {
        const sync = (self: { progress: number }) => {
          progress.current = ripenessAt(self.progress)
          const s = stageAt(self.progress)
          setStage((prev) => (prev === s ? prev : s))
        }
        const st = ScrollTrigger.create({ trigger: storyRef.current, start: 'top top', end: 'bottom bottom', onUpdate: sync, onRefresh: sync })
        sync(st) // bila pengguna sudah menggulir sebelum GSAP siap
        if (!reduced()) {
          gsap.utils.toArray<HTMLElement>('[data-leaf]').forEach((el, i) => {
            gsap.to(el, {
              yPercent: i % 2 ? -9 : 9,
              xPercent: i % 2 ? 3 : -3,
              ease: 'none',
              scrollTrigger: { trigger: storyRef.current, start: 'top top', end: 'bottom bottom', scrub: true },
            })
          })
        }
      }, storyRef)
      revert = () => ctx.revert()
    })
    return () => {
      cancelled = true
      revert?.()
    }
  }, [])

  const poster = Math.min(3, Math.max(0, stage === 0 ? 0 : stage - 1))
  const glow = ['#9db63e', '#9db63e', '#c9d24a', '#f5ce42', '#b98a4a'][stage]

  return (
    <main>
      {/* ======================= HERO + CERITA PEMATANGAN ======================= */}
      <div ref={storyRef} className="relative h-[460svh] motion-reduce:h-[100svh]">
        <div ref={stickyRef} className="grain on-dark sticky top-0 h-[100svh] w-full overflow-hidden text-ivory">
          <BotanicalBackdrop />
          <div
            aria-hidden="true"
            className="hero-glow absolute left-[58%] top-[44%] size-[calc(min(70vw,720px)+128px)] -translate-x-1/2 -translate-y-1/2 opacity-[0.22] transition-[background-color] duration-700 max-sm:left-1/2 max-sm:top-[30%]"
            style={{ backgroundColor: glow }}
          />

          {/* Poster statis: tampil segera, juga fallback tanpa WebGL */}
          <picture>
            <source media="(max-width: 639px)" srcSet={`/fallback/banana-m-${poster}.webp`} />
            <img
              src={`/fallback/banana-${poster}.webp`}
              alt=""
              fetchPriority="high"
              decoding="async"
              className={`pointer-events-none absolute inset-0 size-full object-cover transition-opacity duration-500 ${sceneReady ? 'opacity-0' : 'opacity-100'}`}
            />
          </picture>
          {mountScene && (
            <div className="absolute inset-0" style={{ opacity: sceneReady ? 1 : 0, transition: 'opacity 600ms' }}>
              <Suspense fallback={null}>
                <BananaScene progress={progress} hud={hudRef} still={still} active={active} onReady={onSceneReady} />
              </Suspense>
            </div>
          )}

          {/* Braket HUD: mengikuti proyeksi bounding box 3D yang sebenarnya */}
          {sceneReady && (
            <div
              ref={hudRef}
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-0 text-lime/90 transition-opacity duration-500 max-sm:hidden"
              style={{ opacity: stage === 0 ? 0.9 : 0.55 }}
            >
              <div className="brackets" style={{ ['--s' as string]: '26px' }} />
              <span className="mono absolute -top-6 left-0 text-[0.75rem] text-lime/80">objek: pisang</span>
              <span className="mono absolute -top-6 right-0 text-[0.75rem] text-ivory/60">ilustrasi 3D, bukan prediksi</span>
            </div>
          )}

          {/* Konten tahap 0: hero */}
          <div
            className="absolute inset-0 flex flex-col justify-end px-5 pb-10 sm:px-8 sm:pb-14"
            style={{ pointerEvents: stage === 0 ? 'auto' : 'none', opacity: stage === 0 ? 1 : 0, transform: stage === 0 ? 'none' : 'translateY(-24px)', transition: 'opacity 500ms var(--ease-out-quart), transform 500ms var(--ease-out-quart)' }}
            aria-hidden={stage !== 0}
          >
            <div ref={headRef} className="mx-auto w-full max-w-[1440px]">
              <h1
                className="font-display text-[clamp(2.7rem,8.4vw,8.8rem)] leading-[0.86] tracking-[-0.045em]"
                style={{ fontStretch: '78%', fontWeight: 720 }}
              >
                <span className="block overflow-hidden pb-[0.06em]">
                  <span data-line className="block">Kenali kematangan</span>
                </span>
                <span className="block overflow-hidden pb-[0.08em] text-lime">
                  <span data-line className="block" style={{ '--d': '80ms' } as React.CSSProperties}>dari foto pisang</span>
                </span>
              </h1>
              <div className="mt-7 grid items-end gap-6 md:grid-cols-[minmax(0,34rem)_1fr]">
                <p data-intro className="max-w-[34rem] text-[1.08rem] leading-relaxed text-ivory/85">
                  Unggah foto pisang. BananaLens menentukan tingkat kematangannya dan menunjukkan bagian gambar yang paling memengaruhi keputusan model.
                </p>
                <div data-intro className="flex flex-wrap gap-3 md:justify-end" style={{ '--d': '140ms' } as React.CSSProperties}>
                  <Link to="/scanner" className="btn btn-lime">
                    Mulai Analisis <ArrowRight size={20} weight="bold" />
                  </Link>
                  <Link to="/evaluasi" className="btn btn-ghost-dark">
                    Pelajari Model
                  </Link>
                </div>
              </div>
              <p data-intro style={{ '--d': '200ms' } as React.CSSProperties} className="mono mt-8 hidden text-[0.8rem] text-ivory/50 sm:block">
                Gulir untuk melihat ilustrasi proses pematangan
              </p>
            </div>
          </div>

          {/* Konten tahap 1–4: ilustrasi pematangan */}
          {STORY.map((s, i) => {
            const on = stage === i + 1
            const m = CLASS_META[s.key]
            return (
              <div
                key={s.key}
                className="pointer-events-none absolute inset-x-0 bottom-0 px-5 pb-12 sm:px-8 sm:pb-16"
                style={{ opacity: on ? 1 : 0, transform: on ? 'none' : 'translateY(18px)', transition: 'opacity 450ms var(--ease-out-quart), transform 450ms var(--ease-out-quart)' }}
                aria-hidden={!on}
              >
                <div className="mx-auto max-w-[1440px]">
                  <div className="flex items-center gap-3">
                    <span className="size-3 rounded-full" style={{ background: m.color }} />
                    <span className="mono text-sm text-ivory/70">Kelas model: {s.key}</span>
                  </div>
                  <h2 className="mt-3 font-display text-[clamp(3rem,9vw,8.5rem)] leading-[0.9] tracking-[-0.04em]" style={{ fontStretch: '80%', fontWeight: 720 }}>
                    {m.id}
                  </h2>
                  <p className="mt-4 max-w-md text-[1.05rem] leading-relaxed text-ivory/85">{s.body}</p>
                  <p className="mono mt-5 text-[0.78rem] text-ivory/55">
                    Warna pada pisang 3D hanya ilustrasi proses pematangan, bukan hasil prediksi model.
                  </p>
                </div>
              </div>
            )
          })}

          {/* Rel tahap */}
          <ol aria-hidden="true" className="absolute right-5 top-1/2 hidden -translate-y-1/2 flex-col items-end gap-4 transition-opacity duration-500 sm:right-8 md:flex" style={{ opacity: stage === 0 ? 0 : 1 }}>
            {CLASS_ORDER.map((k, i) => {
              const on = stage === i + 1
              return (
                <li key={k} className="flex items-center gap-3 transition-opacity duration-300" style={{ opacity: on ? 1 : 0.45 }}>
                  <span className="mono text-[0.78rem]">{CLASS_META[k].id}</span>
                  <span className="h-[2px] transition-[width] duration-300" style={{ width: on ? 36 : 16, background: CLASS_META[k].color }} />
                </li>
              )
            })}
          </ol>
        </div>
      </div>

      {/* ======================= GRAD-CAM ======================= */}
      <section className="relative bg-jungle px-5 py-24 text-ivory sm:px-8 sm:py-32">
        <div className="mx-auto grid max-w-[1440px] gap-14 lg:grid-cols-[1fr_1.05fr] lg:gap-20">
          <div>
            <h2 className="text-[clamp(2.2rem,5.2vw,4.6rem)] leading-[0.95]" style={{ fontStretch: '82%' }}>
              Lihat bagian gambar yang memengaruhi hasil.
            </h2>
            <p className="mt-6 max-w-[34rem] text-[1.05rem] leading-relaxed text-ivory/80">
              Grad-CAM menyorot bagian foto yang paling berpengaruh pada prediksi.
            </p>
            <p className="mt-4 max-w-[34rem] text-[1.05rem] leading-relaxed text-ivory/80">
              Grad-CAM adalah petunjuk visual, bukan penanda lokasi objek atau jaminan prediksi benar.
            </p>
            <Link to="/scanner" className="btn btn-lime mt-9">
              Coba dengan foto Anda <ArrowRight size={20} weight="bold" />
            </Link>
          </div>
          <GradcamSchematic />
        </div>
      </section>

      {/* ======================= ANGKA ======================= */}
      <section className="bg-paper px-5 py-24 text-ink sm:px-8 sm:py-32">
        <div className="mx-auto max-w-[1440px]">
          <h2 className="max-w-4xl text-[clamp(2.2rem,5.2vw,4.6rem)] leading-[0.95]" style={{ fontStretch: '82%' }}>
            Angka yang diuji, termasuk bagian yang belum bagus.
          </h2>
          <dl className="mt-14 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
            <Stat v={`${evalData.final_test.accuracy.toFixed(2).replace('.', ',')}%`} t="Akurasi uji" d={`${evalData.final_test.correct} dari ${evalData.final_test.total} gambar uji diprediksi benar.`} />
            <Stat v={`${evalData.final_test.macro_f1.toFixed(2).replace('.', ',')}%`} t="Macro F1-score" d="Rata-rata F1 keempat kelas dengan bobot sama." />
            <Stat v="76,56%" t="Akurasi varietas Raja" d="Terendah di antara lima varietas. Cavendish tertinggi dengan 96,43%." />
            <Stat v="76,47%" t="Recall Terlalu matang" d="15 dari 68 pisang terlalu matang dikira Matang." />
          </dl>
          <Link to="/evaluasi" className="btn btn-ink mt-14">
            Baca evaluasi lengkap <ArrowRight size={20} weight="bold" />
          </Link>
        </div>
      </section>

      {/* ======================= CARA KERJA ======================= */}
      <section className="bg-ivory px-5 py-24 text-ink sm:px-8 sm:py-28">
        <div className="mx-auto max-w-[1440px]">
          <h2 className="text-[clamp(2rem,4.4vw,3.8rem)] leading-[0.98]" style={{ fontStretch: '82%' }}>
            Tiga langkah dari foto ke penjelasan
          </h2>
          <ol className="mt-12 grid gap-10 md:grid-cols-3">
            {[
              { i: Camera, t: 'Ambil atau unggah foto', d: 'Foto dari kamera ponsel atau berkas JPG, PNG, WebP hingga 8 MB. Foto tidak disimpan di server.' },
              { i: Scan, t: 'Model membaca kematangan', d: 'Gambar diubah ke 224 × 224 piksel dan dinilai EfficientNet-B0. Hasilnya skor untuk empat kelas.' },
              { i: Eye, t: 'Periksa alasannya', d: 'Grad-CAM menampilkan area yang memengaruhi prediksi. Bandingkan dengan penilaian Anda sendiri.' },
            ].map((s, n) => (
              <li key={s.t} className="border-t-2 border-jungle pt-5">
                <s.i size={34} weight="regular" aria-hidden="true" />
                <h3 className="mt-4 text-2xl">
                  <span className="mono mr-2 text-base text-ink-2">{n + 1}.</span>
                  {s.t}
                </h3>
                <p className="mt-2 max-w-sm text-ink-2">{s.d}</p>
              </li>
            ))}
          </ol>
          <div className="mt-14 flex flex-wrap gap-3">
            <Link to="/scanner" className="btn btn-ink">
              Mulai Analisis
            </Link>
            <Link to="/tentang" className="btn btn-ghost">
              Tentang proyek
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}

function Stat({ v, t, d }: { v: string; t: string; d: string }) {
  return (
    <div className="border-t-2 border-jungle pt-4">
      <dd className="font-display text-[clamp(3rem,6vw,5.2rem)] leading-none tracking-tight" style={{ fontStretch: '82%', fontWeight: 700 }}>
        {v}
      </dd>
      <dt className="mt-3 text-lg font-semibold">{t}</dt>
      <p className="mt-1 max-w-[16rem] text-[0.95rem] text-ink-2">{d}</p>
    </div>
  )
}

/** Skema (bukan keluaran model): gambar → peta aktivasi 7×7 → overlay. Diberi label jelas. */
function GradcamSchematic() {
  const cells = Array.from({ length: 49 }, (_, i) => {
    const x = i % 7
    const y = Math.floor(i / 7)
    const d = Math.hypot(x - 3.2, y - 3.4)
    return Math.max(0, 1 - d / 3.6)
  })
  return (
    <figure className="relative">
      <div className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
        <div className="relative aspect-[4/5] border border-ivory/25">
          <div className="absolute inset-0 grid place-items-center">
            <svg viewBox="0 0 120 150" className="w-3/4" role="img" aria-label="Siluet pisang pada foto masukan">
              <path d="M22 44c6 44 34 74 78 80-30 14-76 4-88-44-2-12 2-26 10-36z" fill="#F5CE42" />
              <path d="M22 44c-4-6-6-14-4-22" stroke="#7a8b3a" strokeWidth="5" strokeLinecap="round" fill="none" />
            </svg>
          </div>
          <div className="brackets text-lime/80" />
          <span className="mono absolute -bottom-7 left-0 text-[0.75rem] text-ivory/60">Foto masukan</span>
        </div>
        <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true" className="text-lime">
          <path d="M4 12h14m-5-6 6 6-6 6" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div className="relative aspect-[4/5] border border-ivory/25">
          <div className="absolute inset-0 grid place-items-center opacity-60">
            <svg viewBox="0 0 120 150" className="w-3/4" aria-hidden="true">
              <path d="M22 44c6 44 34 74 78 80-30 14-76 4-88-44-2-12 2-26 10-36z" fill="#F5CE42" />
            </svg>
          </div>
          <div className="absolute inset-0 grid grid-cols-7 grid-rows-7" aria-hidden="true">
            {cells.map((v, i) => (
              <div key={i} style={{ background: `rgba(${v > 0.6 ? '226,72,40' : v > 0.35 ? '245,206,66' : '212,244,120'},${(v * 0.8).toFixed(2)})`, outline: '1px solid rgba(250,251,246,0.07)' }} />
            ))}
          </div>
          <span className="mono absolute -bottom-7 left-0 text-[0.75rem] text-ivory/60">Peta aktivasi 7 × 7</span>
        </div>
      </div>
      <figcaption className="mono mt-12 text-[0.78rem] text-ivory/55">
        Skema ilustratif cara kerja Grad-CAM. Peta nyata dihasilkan untuk setiap foto di halaman Pemindai.
      </figcaption>
    </figure>
  )
}
