import { Check, Scan, WarningCircle } from '@phosphor-icons/react'
import type { Phase } from './Viewport'

/** Layered contours surround a moving waveform. Pure CSS, no frame loop. */
export default function Signal({ phase }: { phase: Phase }) {
  const Icon = phase === 'done' ? Check : phase === 'error' ? WarningCircle : phase === 'rejected' ? Scan : null
  return (
    <div className="signal" data-state={phase} aria-hidden="true">
      <i /><i /><i />
      {Icon ? <Icon weight="bold" size={34} /> : (
        <svg viewBox="0 0 100 42" width="84" fill="none">
          {[0,1,2].map(i => <path key={i} d="M1 21C20 21 22 4 34 5S53 37 65 37 82 21 99 21" stroke="currentColor" strokeWidth={i===0?2.6:1.6}/>)}
        </svg>
      )}
    </div>
  )
}
