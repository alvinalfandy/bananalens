/** Bingkai ulang poster transparan dari adegan beranda, tanpa memuat WebGL. */
export default function BananaPlate({ stage, className }: { stage: number; className?: string }) {
  const x = [630, 600, 562, 516][stage]
  return (
    <svg viewBox={`${x} 155 840 470`} className={className} aria-hidden="true" focusable="false">
      <image href={`/fallback/banana-${stage}.webp`} width="1440" height="900" />
    </svg>
  )
}
