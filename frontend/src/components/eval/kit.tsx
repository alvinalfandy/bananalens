import { useRef, useState } from 'react'

/** Tooltip ringan yang mengikuti pointer di dalam wadah relatif. */
export function useTip() {
  const ref = useRef<HTMLDivElement>(null)
  const [tip, setTip] = useState<{ x: number; y: number; c: React.ReactNode } | null>(null)
  const at = (clientX: number, clientY: number, c: React.ReactNode) => {
    const r = ref.current?.getBoundingClientRect()
    if (r) setTip({ x: clientX - r.left, y: clientY - r.top, c })
  }
  const on = (c: React.ReactNode) => ({
    onMouseMove: (e: React.MouseEvent) => at(e.clientX, e.clientY, c),
    onMouseLeave: () => setTip(null),
    onFocus: (e: React.FocusEvent<HTMLElement>) => {
      const b = e.currentTarget.getBoundingClientRect()
      at(b.left + b.width / 2, b.top, c)
    },
    onBlur: () => setTip(null),
  })
  const el = tip && (
    <div
      role="tooltip"
      className="pointer-events-none absolute z-30 w-max max-w-[12rem] border border-ivory/20 bg-jungle px-3 py-2 text-[0.78rem] leading-snug text-ivory shadow-[0_8px_30px_rgba(16,42,29,0.35)]"
      style={{ left: `clamp(6rem, ${tip.x}px, 100% - 6rem)`, top: tip.y, transform: 'translate(-50%, calc(-100% - 12px))' }}
    >
      {tip.c}
    </div>
  )
  return { ref, on, el }
}

export function Tag({ children, tone = 'test' }: { children: React.ReactNode; tone?: 'val' | 'test' | 'extra' }) {
  const s = { val: 'bg-[#e4ecc8] text-[#33431a]', test: 'bg-jungle text-ivory', extra: 'bg-[#f3e3c8] text-[#5a3a14]' }[tone]
  return <span className={`mono inline-block px-2 py-1 text-[0.76rem] ${s}`}>{children}</span>
}

export function Section({ id, title, tag, intro, children, tint }: { id: string; title: string; tag?: React.ReactNode; intro?: React.ReactNode; children: React.ReactNode; tint?: boolean }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className={`${tint ? 'bg-ivory' : ''} px-5 py-16 sm:px-8 sm:py-24`}>
      <div className="mx-auto grid max-w-[1440px] gap-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16">
        <div className="lg:sticky lg:top-36 lg:self-start">
          <h2 id={`${id}-h`} className="text-[clamp(1.8rem,3.2vw,2.7rem)] leading-[1]" style={{ fontStretch: '84%' }}>
            {title}
          </h2>
          {tag && <div className="mt-4">{tag}</div>}
          {intro && <div className="mt-4 max-w-sm text-[1rem] leading-relaxed text-ink-2">{intro}</div>}
        </div>
        <div className="min-w-0">{children}</div>
      </div>
    </section>
  )
}

export const Segmented = <T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: readonly (readonly [T, string])[]; label: string }) => (
  <div className="inline-flex flex-wrap gap-1 border border-ink/80 p-0.5" role="group" aria-label={label}>
    {options.map(([v, l]) => (
      <button key={v} aria-pressed={value === v} onClick={() => onChange(v)} className={`min-h-10 px-3 text-sm font-semibold transition-colors ${value === v ? 'bg-jungle text-ivory' : 'hover:bg-line/60'}`}>
        {l}
      </button>
    ))}
  </div>
)

export type TrackPoint = { v: number; kind: 'hollow' | 'solid' | 'tick'; color: string; name: string }

/**
 * Jalur nilai (dumbbell): satu baris dengan beberapa penanda pada skala min..max.
 * Pemanggil wajib memberi label bila rentang bukan 0..100.
 */
export function Track({ min, max, points, on, ticks, run }: { min: number; max: number; points: TrackPoint[]; on: ReturnType<typeof useTip>['on']; ticks: number[]; run: boolean }) {
  const x = (v: number) => `${((v - min) / (max - min)) * 100}%`
  const vs = points.filter((p) => p.kind !== 'tick').map((p) => p.v)
  const lo = Math.min(...vs)
  const hi = Math.max(...vs)
  return (
    <div className="relative h-11">
      {ticks.map((t) => (
        <span key={t} aria-hidden="true" className="absolute inset-y-0 w-px bg-ink/10" style={{ left: x(t) }} />
      ))}
      <span aria-hidden="true" className="absolute left-0 right-0 top-1/2 h-px bg-ink/25" />
      {vs.length > 1 && (
        <span
          aria-hidden="true"
          className="absolute top-1/2 h-[3px] -translate-y-1/2 origin-left bg-ink/35 transition-transform duration-[900ms] ease-out"
          style={{ left: x(lo), width: `calc(${x(hi)} - ${x(lo)})`, transform: run ? 'scaleX(1)' : 'scaleX(0)' }}
        />
      )}
      {points.map((p) => (
        <button
          key={p.name}
          type="button"
          aria-label={`${p.name}: ${p.v.toFixed(2).replace('.', ',')}%`}
          {...on(<><strong>{p.name}</strong><br />{p.v.toFixed(2).replace('.', ',')}%</>)}
          className="absolute top-1/2 grid size-6 -translate-x-1/2 -translate-y-1/2 place-items-center outline-offset-2 transition-[left,opacity] duration-[900ms] ease-out"
          style={{ left: run ? x(p.v) : x(min), opacity: run ? 1 : 0 }}
        >
          {p.kind === 'tick' ? (
            <span className="block h-6 w-[3px]" style={{ background: p.color }} />
          ) : (
            <span className="block size-4 rounded-full" style={p.kind === 'solid' ? { background: p.color } : { border: `2.5px solid ${p.color}`, background: '#f0f3e7' }} />
          )}
        </button>
      ))}
    </div>
  )
}

export function Axis({ min, max, ticks }: { min: number; max: number; ticks: number[] }) {
  return (
    <div aria-hidden="true" className="mono relative mt-1 h-4 text-[0.7rem] text-ink-2">
      {ticks.map((t) => (
        <span key={t} className="absolute -translate-x-1/2" style={{ left: `${((t - min) / (max - min)) * 100}%` }}>
          {t}
        </span>
      ))}
    </div>
  )
}
