import { useRef } from 'react'
import { gsap, MOTION_OK, useGSAP } from '@claimdesk/shared/motion'

/**
 * A count that rolls to its new value like an odometer when the queue
 * refreshes: up when work arrives, down when it is cleared.
 */
export function RollingCount({ value }: { value: number }) {
  const root = useRef<HTMLSpanElement>(null)
  const previous = useRef(value)
  useGSAP(
    () => {
      const from = previous.current
      previous.current = value
      if (from === value) return
      const media = gsap.matchMedia()
      media.add(MOTION_OK, () => {
        gsap.fromTo(
          '.rolling-digit',
          { yPercent: value > from ? 100 : -100, opacity: 0 },
          { yPercent: 0, opacity: 1, duration: 0.45, ease: 'expo.out' },
        )
        gsap.fromTo(root.current, { scale: 1.25 }, { scale: 1, duration: 0.6, ease: 'expo.out' })
      })
      return () => media.revert()
    },
    { scope: root, dependencies: [value] },
  )
  return (
    <span ref={root} className="rolling-count">
      <span className="rolling-digit">{value}</span>
    </span>
  )
}
