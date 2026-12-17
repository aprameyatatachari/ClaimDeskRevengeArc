import { useCallback, useEffect, useRef } from 'react'
import { ArrowRight } from 'lucide-react'

import { Button } from '@/shared/ui/button'
import { gsap, MOTION_OK, MOTION_REDUCED, useGSAP } from '@/shared/lib/motion'

const DROP_PX = 8
const DROP_FROM_SCALE = 1.08
const DROP_MS = 160
const INK_MS = 140
const SETTLE_MS = 450

type Props = {
  claimId: string
  /** Opens the new claim. Called exactly once, whether the stamp finishes or is skipped. */
  onDone: () => void
}

/**
 * The moment a claim is filed: its reference is stamped onto the sheet, then the claim opens.
 * The reference and the way onward show at once, so nobody has to wait for the motion.
 */
export function SubmissionStamp({ claimId, onDone }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const skip = useRef<HTMLButtonElement>(null)
  const hasFinished = useRef(false)
  // Skip and completion share this one guarded handler, so the claim opens only once.
  const finish = useCallback(() => {
    if (hasFinished.current) return
    hasFinished.current = true
    onDone()
  }, [onDone])

  useEffect(() => {
    skip.current?.focus()
  }, [])

  useGSAP(
    () => {
      const media = gsap.matchMedia()
      media.add(MOTION_REDUCED, () => finish())
      media.add(MOTION_OK, () => {
        gsap
          .timeline({ onComplete: finish })
          .fromTo(
            '[data-stamp]',
            { y: -DROP_PX, scale: DROP_FROM_SCALE, opacity: 0 },
            { y: 0, scale: 1, opacity: 1, duration: DROP_MS / 1000, ease: 'power2.out' },
          )
          .fromTo(
            '[data-stamp-ink]',
            { opacity: 0.35 },
            { opacity: 1, duration: INK_MS / 1000, ease: 'sine.out' },
          )
          .to({}, { duration: (SETTLE_MS - DROP_MS - INK_MS) / 1000 })
      })
      return () => media.revert()
    },
    { scope: root },
  )

  return (
    <div className="stamp-overlay" role="dialog" aria-modal="true" aria-labelledby="stamp-title">
      <div ref={root} className="stamp-sheet">
        <p id="stamp-title" className="stamp-title">
          Claim filed
        </p>
        <p className="stamp-mark" data-stamp>
          <span data-stamp-ink>
            <span className="stamp-label">Reference</span>
            <span className="stamp-reference tabular">{claimId}</span>
          </span>
        </p>
        <Button ref={skip} variant="signal" size="lg" className="mt-6 w-full" onClick={finish}>
          Go to my claim now
          <ArrowRight aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}
