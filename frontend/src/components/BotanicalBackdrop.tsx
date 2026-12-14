import { useMemo } from 'react'

/** Daun pisang siluet prosedural (SVG), digambar dari kurva — bukan aset pihak ketiga. */
function leafPath(len: number, wid: number, bend: number, seed: number) {
  let s = seed
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const N = 46
  const mid: [number, number][] = []
  const left: [number, number][] = []
  const right: [number, number][] = []
  const veins: string[] = []
  for (let i = 0; i <= N; i++) {
    const t = i / N
    const x = t * len
    const y = Math.sin(t * Math.PI * 0.9) * bend
    mid.push([x, y])
    const dy = (Math.cos(t * Math.PI * 0.9) * Math.PI * 0.9 * bend) / len
    const nx = -dy, ny = 1
    const nl = Math.hypot(nx, ny)
    const w = wid * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.75) * (1 - 0.3 * t)
    const tearL = i % 3 === 0 && t > 0.15 && t < 0.92 ? 0.55 + rnd() * 0.4 : 1
    const tearR = i % 3 === 1 && t > 0.15 && t < 0.92 ? 0.5 + rnd() * 0.4 : 1
    left.push([x + (nx / nl) * w * tearL, y + (ny / nl) * w * tearL])
    right.push([x - (nx / nl) * w * tearR, y - (ny / nl) * w * tearR])
    if (i > 2 && i < N - 1 && i % 2 === 0) {
      veins.push(`M${x.toFixed(1)} ${y.toFixed(1)}L${left[i][0].toFixed(1)} ${left[i][1].toFixed(1)}`)
      veins.push(`M${x.toFixed(1)} ${y.toFixed(1)}L${right[i][0].toFixed(1)} ${right[i][1].toFixed(1)}`)
    }
  }
  const pts = [...left, ...right.reverse()]
  const body = 'M' + pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L') + 'Z'
  const rib = 'M' + mid.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')
  return { body, rib, veins: veins.join('') }
}

const LEAVES = [
  { x: -6, y: 4, r: 24, s: 1.15, o: 0.95, len: 900, wid: 150, bend: 70, seed: 7, blur: 0 },
  { x: 78, y: -12, r: 160, s: 1.35, o: 0.85, len: 900, wid: 170, bend: -60, seed: 19, blur: 5 },
  { x: 100, y: 88, r: 205, s: 1.0, o: 0.9, len: 800, wid: 130, bend: 50, seed: 31, blur: 0 },
  { x: -10, y: 96, r: -28, s: 1.5, o: 0.8, len: 900, wid: 160, bend: -80, seed: 43, blur: 7 },
]

export default function BotanicalBackdrop() {
  const leaves = useMemo(() => LEAVES.map((l) => ({ ...l, ...leafPath(l.len, l.wid, l.bend, l.seed) })), [])
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(70% 60% at 68% 42%, #1d4a35 0%, rgba(23,56,42,0.55) 38%, transparent 70%), radial-gradient(60% 50% at 10% 100%, #0b1f15 0%, transparent 70%), #102A1D',
        }}
      />
      {leaves.map((l, i) => (
        <svg
          key={i}
          data-leaf
          className="absolute"
          style={{
            left: `${l.x}%`,
            top: `${l.y}%`,
            width: `${l.len * l.s}px`,
            height: `${l.wid * 2.4 * l.s}px`,
            transform: `translate(-50%,-50%) rotate(${l.r}deg)`,
            opacity: l.o,
            filter: l.blur ? `blur(${l.blur}px)` : undefined,
          }}
          viewBox={`-20 ${-l.wid - 40} ${l.len + 40} ${l.wid * 2 + 80}`}
        >
          <defs>
            <linearGradient id={`lg${i}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#2c6247" />
              <stop offset="0.5" stopColor="#173a2a" />
              <stop offset="1" stopColor="#0d2418" />
            </linearGradient>
          </defs>
          <path d={l.body} fill={`url(#lg${i})`} />
          <path d={l.veins} stroke="#d4f478" strokeOpacity="0.07" strokeWidth="1.4" fill="none" />
          <path d={l.rib} stroke="#d4f478" strokeOpacity="0.18" strokeWidth="3" fill="none" strokeLinecap="round" />
        </svg>
      ))}
      <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(16,42,29,0.55) 0%, transparent 28%, transparent 62%, rgba(16,42,29,0.9) 100%)' }} />
    </div>
  )
}
