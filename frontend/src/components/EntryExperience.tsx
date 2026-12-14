import { useEffect, useRef, useState } from 'react'

export function PageLoading() {
  return <div className="page-loading" role="status" aria-label="Memuat halaman"><span /><p>Memuat halaman…</p></div>
}

export default function EntryExperience() {
  const [visible, setVisible] = useState(false)
  const entered = useRef(false)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    try {
      if (!entered.current && sessionStorage.getItem('bananalens:intro')) return
      sessionStorage.setItem('bananalens:intro', '1')
      entered.current = true
    } catch { return }
    setVisible(true)
    const timer = window.setTimeout(() => setVisible(false), 1700)
    return () => window.clearTimeout(timer)
  }, [])
  if (!visible) return null
  return <aside className="entry-intro" aria-hidden="true">
    <div className="entry-specimen">
      <svg viewBox="0 0 100 100" fill="none"><path d="M24 20C17 53 39 79 73 70C58 92 25 81 17 60C11 43 17 28 24 20Z" fill="#438D46" /><path className="entry-ripe" d="M24 20C17 53 39 79 73 70C58 92 25 81 17 60C11 43 17 28 24 20Z" fill="#EAC044" /><path d="m24 20 3-8M73 70l6-3" stroke="#A6BC48" strokeWidth="4" strokeLinecap="round" /></svg>
      <span className="entry-scan" />
    </div>
    <div><strong>BananaLens</strong><span className="entry-stages"><i /><i /><i /><i /></span></div>
  </aside>
}
