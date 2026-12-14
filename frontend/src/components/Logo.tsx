/** Logo dengan maskot terpisah agar tulisan memakai font dan warna tema situs. */
export function Logo({ onDark = false, size = 'nav', className = '' }: { onDark?: boolean; size?: 'nav' | 'footer'; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-[10px] align-middle ${className}`}>
      <img
        src="/brand/mascot.webp"
        alt=""
        width={size === 'footer' ? 40 : 40}
        height={size === 'footer' ? 40 : 40}
        className="size-8 object-contain sm:size-10"
        decoding="async"
      />
      <span className={`font-display text-[1.35rem] leading-none font-bold tracking-tight ${onDark ? 'text-ivory' : 'text-jungle'}`}>
        Banana<span className="text-[#F5CE42]">Lens</span>
      </span>
    </span>
  )
}
