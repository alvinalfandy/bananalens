import { lazy, Suspense, useEffect, useRef } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import Layout from './components/Layout'
import Landing from './pages/Landing' // eager: halaman utama di-prerender saat build

const Scanner = lazy(() => import('./pages/Scanner'))
const Evaluation = lazy(() => import('./pages/Evaluation'))
const About = lazy(() => import('./pages/About'))
const NotFound = lazy(() => import('./pages/NotFound'))

function RouteEffects() {
  const { pathname } = useLocation()
  const previous = useRef(pathname)
  useEffect(() => {
    // Jangan lompat ke atas saat muat pertama (pengguna bisa saja sudah menggulir HTML prerender).
    if (previous.current !== pathname) window.scrollTo(0, 0)
    previous.current = pathname
    document.body.dataset.theme = pathname === '/' ? 'dark' : 'light'
    const titles: Record<string, string> = {
      '/': 'BananaLens — Kematangan pisang dari foto',
      '/scanner': 'Pindai foto — BananaLens',
      '/evaluasi': 'Hasil pengujian — BananaLens',
      '/tentang': 'Tentang BananaLens',
    }
    document.title = titles[pathname] ?? 'Halaman tidak ditemukan — BananaLens'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', pathname === '/' ? '#102A1D' : '#F0F3E7')
  }, [pathname])
  return null
}

export default function App() {
  return (
    <>
      <RouteEffects />
      <Layout>
        <Suspense fallback={<div className="min-h-[60svh]" aria-busy="true" />}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/scanner" element={<Scanner />} />
            <Route path="/evaluasi" element={<Evaluation />} />
            <Route path="/tentang" element={<About />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </Layout>
    </>
  )
}
