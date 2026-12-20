import { Component, lazy, Suspense, useLayoutEffect } from 'react'
import type { ReactNode } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import Layout from './components/Layout'

const Landing = lazy(() => import('./pages/Landing'))
const Scanner = lazy(() => import('./pages/Scanner'))
const Evaluation = lazy(() => import('./pages/Evaluation'))
const About = lazy(() => import('./pages/About'))
const NotFound = lazy(() => import('./pages/NotFound'))

const titles: Record<string, string> = {
  '/': 'BananaLens — Kematangan pisang dari foto',
  '/scanner': 'Pindai foto — BananaLens',
  '/evaluasi': 'Hasil pengujian — BananaLens',
  '/tentang': 'Tentang BananaLens',
}

function RouteEffects() {
  const { pathname, hash } = useLocation()
  useLayoutEffect(() => {
    document.title = titles[pathname.toLowerCase().replace(/\/+$/, '') || '/'] ?? 'Halaman tidak ditemukan — BananaLens'
    if (!hash) window.scrollTo(0, 0)
    else document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [pathname, hash])
  useLayoutEffect(() => {
    const boot = document.getElementById('bl-boot')
    if (boot) {
      boot.classList.add('is-ready')
      const animations = boot.getAnimations?.() ?? []
      void Promise.allSettled(animations.map(a => a.finished)).then(() => boot.remove())
    }
  }, [])
  return null
}

// Beri jalan untuk memuat ulang HTML bila tab lama meminta chunk yang sudah berganti.
class PageBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { document.getElementById('bl-boot')?.remove() }
  render() {
    if (!this.state.failed) return this.props.children
    return <main role="alert" className="grid min-h-svh place-content-center gap-5 px-6">
      <h1 className="text-3xl">Halaman gagal dimuat</h1>
      <button className="btn btn-lime" onClick={() => location.reload()}>Muat ulang</button>
    </main>
  }
}

export default function App() {
  const { pathname } = useLocation()
  return (
    <PageBoundary>
      <Suspense fallback={<p className="sr-only" role="status">Memuat BananaLens…</p>}>
        <RouteEffects />
        <span key={pathname} aria-hidden="true" className="route-sweep" />
        <Layout>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/scanner" element={<Scanner />} />
            <Route path="/evaluasi" element={<Evaluation />} />
            <Route path="/tentang" element={<About />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Layout>
      </Suspense>
    </PageBoundary>
  )
}
