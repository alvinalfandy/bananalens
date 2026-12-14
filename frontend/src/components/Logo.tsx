/**
 * Logo resmi BananaLens. `onDark` memakai varian yang sama persis, hanya teks "Banana"
 * dan braket pindai berwarna ivory agar terbaca di latar gelap.
 */
export function Logo({ onDark = false, size = 'nav', className = '' }: { onDark?: boolean; size?: 'nav' | 'footer'; className?: string }) {
  const base = `/brand/${onDark ? 'logo-on-dark' : 'logo'}`
  return (
    <img
      src={`${base}-320.webp`}
      srcSet={`${base}-320.webp 320w, ${base}-640.webp 640w`}
      sizes={size === 'footer' ? '240px' : '(min-width: 640px) 160px, 136px'}
      alt="BananaLens"
      width={1364}
      height={519}
      className={`block h-auto ${size === 'footer' ? 'w-[240px]' : 'w-[136px] sm:w-[160px]'} ${className}`}
      decoding="async"
      loading={size === 'footer' ? 'lazy' : 'eager'}
    />
  )
}
