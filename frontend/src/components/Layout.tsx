import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { List, X } from '@phosphor-icons/react'
import { Logo } from './Logo'

const LINKS = [
  { to: '/scanner', label: 'Pemindai' },
  { to: '/evaluasi', label: 'Evaluasi model' },
  { to: '/tentang', label: 'Tentang' },
]

function Nav() {
  const { pathname } = useLocation()
  const dark = pathname === '/'
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    const f = () => setScrolled(window.scrollY > 24)
    f()
    window.addEventListener('scroll', f, { passive: true })
    return () => window.removeEventListener('scroll', f)
  }, [])
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [open])

  const tone = dark ? `text-ivory on-dark transition-colors duration-300 ${scrolled || open ? 'bg-jungle/85 backdrop-blur-sm' : ''}` : 'text-ink border-b border-line/70 bg-paper/90 backdrop-blur-sm'
  const link = (active: boolean) =>
    `relative px-1 py-2 text-[0.95rem] font-medium transition-colors ${
      active ? (dark ? 'text-lime' : 'text-jungle') : dark ? 'text-ivory/80 hover:text-ivory' : 'text-ink-2 hover:text-ink'
    } after:absolute after:inset-x-1 after:-bottom-0.5 after:h-[2px] after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-200 ${
      active ? 'after:scale-x-100' : ''
    }`

  return (
    <header className={`fixed inset-x-0 top-0 z-50 ${tone}`}>
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-5 sm:px-8">
        <Link to="/" aria-label="BananaLens, ke beranda" className="rounded">
          <Logo onDark={dark} />
        </Link>
        <nav aria-label="Navigasi utama" className="hidden items-center gap-7 sm:flex">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} className={({ isActive }) => link(isActive)}>
              {l.label}
            </NavLink>
          ))}
          <Link to="/scanner" className={`btn !min-h-10 !px-4 !text-[0.92rem] ${dark ? 'btn-lime' : 'btn-ink'}`}>
            Mulai Analisis
          </Link>
        </nav>
        <button
          className="grid size-11 place-items-center rounded sm:hidden"
          aria-expanded={open}
          aria-controls="menu-mobile"
          aria-label={open ? 'Tutup menu' : 'Buka menu'}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={26} /> : <List size={26} />}
        </button>
      </div>
      {open && (
        <nav id="menu-mobile" aria-label="Menu seluler" className={`border-t px-5 pb-5 pt-2 sm:hidden ${dark ? 'border-ivory/15 bg-jungle' : 'border-line bg-paper'}`}>
          <ul className="flex flex-col">
            {LINKS.map((l) => (
              <li key={l.to}>
                <NavLink to={l.to} className="block py-3.5 font-display text-2xl font-semibold">
                  {l.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  )
}

function Footer() {
  const { pathname } = useLocation()
  const [year, setYear] = useState(__BUILD_YEAR__) // sama dengan HTML prerender, lalu disesuaikan
  useEffect(() => setYear(new Date().getFullYear()), [])
  const dark = pathname === '/'
  return (
    <footer className={dark ? 'bg-jungle text-ivory/80' : 'bg-jungle text-ivory/80'}>
      <div className="mx-auto grid max-w-[1440px] gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="on-dark max-w-sm">
          <Logo onDark size="footer" />
          <p className="mt-4 text-[0.95rem] leading-relaxed">
            Klasifikasi kematangan pisang dari foto.
          </p>
        </div>
        <nav aria-label="Tautan footer" className="on-dark">
          <p className="mono text-sm text-ivory/55">Navigasi</p>
          <ul className="mt-3 space-y-2">
            {LINKS.map((l) => (
              <li key={l.to}>
                <Link className="hover:text-lime" to={l.to}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="self-end text-sm text-ivory/60">© {year} BananaLens</p>
      </div>
    </footer>
  )
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a className="skip-link" href="#konten">
        Lewati ke konten
      </a>
      <Nav />
      <div id="konten" tabIndex={-1} className="outline-none">
        {children}
      </div>
      <Footer />
    </>
  )
}
