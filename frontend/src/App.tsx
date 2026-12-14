import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import Layout from './components/Layout'
import EntryExperience, { PageLoading } from './components/EntryExperience'

const Landing = lazy(() => import('./pages/Landing'))
const Scanner = lazy(() => import('./pages/Scanner'))
const Evaluation = lazy(() => import('./pages/Evaluation'))
const About = lazy(() => import('./pages/About'))
const NotFound = lazy(() => import('./pages/NotFound'))

function RouteEffects() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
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
  const { pathname } = useLocation()
  return (
    <>
      <RouteEffects />
      <EntryExperience />
      <Layout>
        <Suspense fallback={<PageLoading />}>
          <div key={pathname} className="page-reveal">
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/scanner" element={<Scanner />} />
            <Route path="/evaluasi" element={<Evaluation />} />
            <Route path="/tentang" element={<About />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          </div>
        </Suspense>
      </Layout>
    </>
  )
}
