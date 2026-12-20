import { Link } from 'react-router-dom'
export default function NotFound() {
  return (
    <main className="on-dark mx-auto grid min-h-[70svh] max-w-3xl place-content-center px-6 pt-24 text-center">
      <h1 className="text-5xl sm:text-7xl">Halaman tidak ditemukan</h1>
      <p className="mt-4 text-ivory/80">Alamat yang Anda buka tidak ada. Kembali ke beranda atau langsung mulai memindai.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn btn-ghost">Ke beranda</Link>
        <Link to="/scanner" className="btn btn-lime">Mulai Analisis</Link>
      </div>
    </main>
  )
}
