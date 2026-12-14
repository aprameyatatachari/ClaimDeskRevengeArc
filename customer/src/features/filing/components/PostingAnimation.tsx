import { useEffect, useRef } from 'react'
import { CLAIM_TYPE_LABELS, formatInr } from '@claimdesk/shared/format'

import { Button } from '@/shared/ui/button'
import { gsap, MOTION_OK, useGSAP } from '@/shared/lib/motion'
import type { ClaimSummary } from '@/features/claims/types'

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'
/** How long the "sent" state stays up when motion is reduced, before moving on. */
const REDUCED_HOLD_SECONDS = 1.2

type Props = {
  claim: Pick<ClaimSummary, 'claim_id' | 'claim_type' | 'estimated_payable_inr'>
  onDone: () => void
}

/**
 * Shown right after a claim is filed: the claim folds into a letter, goes into an envelope and
 * drops into the ClaimDesk letterbox, on its way to the claims team. Calls `onDone` at the end,
 * or straight away when the customer chooses to skip it.
 */
export function PostingAnimation({ claim, onDone }: Props) {
  const stage = useRef<HTMLDivElement>(null)
  const skip = useRef<HTMLButtonElement>(null)
  const finished = useRef(false)

  const finish = () => {
    if (finished.current) return
    finished.current = true
    onDone()
  }

  useEffect(() => {
    skip.current?.focus()
  }, [])

  useGSAP(
    () => {
      const media = gsap.matchMedia()
      media.add(MOTION_OK, () => {
        // The envelope sits just in front of the folded flaps; its flap starts open.
        gsap.set('[data-part="envelope"]', { z: 6 })
        gsap.set('[data-part="flap"]', { rotationX: -180 })
        const timeline = gsap.timeline({ onComplete: finish })
        timeline
          .from('[data-part="letter"]', { y: 24, opacity: 0, duration: 0.35, ease: 'power2.out' })
          .to(
            '[data-part="top"]',
            { rotationX: -180, duration: 0.45, ease: 'power2.inOut' },
            '+=0.25',
          )
          .to('[data-part="bottom"]', { rotationX: 180, duration: 0.45, ease: 'power2.inOut' })
          .to('[data-part="envelope"]', { opacity: 1, duration: 0.2 })
          .to('[data-part="flap"]', { rotationX: 0, duration: 0.3, ease: 'power2.in' })
          .to('[data-part="letter"]', {
            scale: 0.6,
            rotation: -4,
            duration: 0.25,
            ease: 'power2.out',
          })
          .to('[data-part="letter"]', { y: 270, rotation: 0, duration: 0.55, ease: 'power3.in' })
          .to('[data-part="box"]', { y: 6, duration: 0.08, yoyo: true, repeat: 1 }, '-=0.05')
          .from('[data-part="sent"]', { opacity: 0, y: 8, duration: 0.3 })
          .to({}, { duration: 0.6 })
      })
      media.add(REDUCED_MOTION, () => {
        gsap.set('[data-part="letter"]', { opacity: 0 })
        gsap.delayedCall(REDUCED_HOLD_SECONDS, finish)
      })
    },
    { scope: stage },
  )

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="posting-title"
      className="bg-paper-2 fixed inset-0 z-50 grid place-items-center overflow-hidden px-4"
    >
      <div ref={stage} className="flex w-full max-w-sm flex-col items-center">
        <div className="relative h-[27rem] w-full [perspective:900px]">
          <article
            data-part="letter"
            aria-hidden="true"
            className="absolute top-0 left-1/2 z-10 h-60 w-64 -translate-x-1/2 [transform-style:preserve-3d]"
          >
            <div
              data-part="top"
              className="bg-paper border-ink absolute inset-x-0 top-0 z-20 h-20 origin-bottom border-2 border-b-0 p-3 [transform-style:preserve-3d]"
            >
              <div className="[backface-visibility:hidden]">
                <p className="text-graphite text-xs font-bold tracking-[0.06em] uppercase">
                  To the claims team
                </p>
                <p className="mt-1 text-xl font-black tracking-tight">{claim.claim_id}</p>
              </div>
            </div>
            <div className="bg-paper border-ink absolute inset-x-0 top-20 h-20 border-x-2 border-dashed px-3 pt-2">
              <p className="font-bold">{CLAIM_TYPE_LABELS[claim.claim_type]}</p>
              <p className="text-graphite text-sm">
                Estimate {formatInr(claim.estimated_payable_inr)}
              </p>
            </div>
            <div
              data-part="bottom"
              className="bg-paper border-ink absolute inset-x-0 top-40 h-20 origin-top border-2 border-t-0 p-3 [transform-style:preserve-3d]"
            >
              <p className="text-graphite text-xs [backface-visibility:hidden]">
                Photos and documents attached. We reply within 48 hours.
              </p>
            </div>
            <div
              data-part="envelope"
              className="bg-paper border-ink absolute inset-x-0 top-20 h-20 border-2 opacity-0"
            >
              <svg
                viewBox="0 0 100 40"
                preserveAspectRatio="none"
                className="absolute inset-0 size-full"
              >
                <path d="M0 40 L38 18 M100 40 L62 18" stroke="var(--ink)" strokeWidth="1" />
              </svg>
              <div
                data-part="flap"
                className="bg-marker border-ink absolute inset-x-0 top-0 h-full origin-top border-b-2 [clip-path:polygon(0_0,100%_0,50%_60%)]"
              />
              <span className="bg-ink text-paper absolute right-2 bottom-2 px-1.5 text-[0.625rem] font-bold">
                {claim.claim_id}
              </span>
            </div>
          </article>

          <div
            data-part="box"
            aria-hidden="true"
            className="absolute bottom-0 left-1/2 z-20 w-72 -translate-x-1/2"
          >
            <div className="bg-marker border-ink h-28 border-2 px-4 pt-3">
              <div className="bg-ink mx-auto h-2.5 w-44" />
              <p className="mt-4 text-center text-xs font-black tracking-[0.18em] uppercase">
                ClaimDesk post
              </p>
            </div>
            <div className="bg-ink mx-auto h-6 w-4" />
          </div>
        </div>

        <div data-part="sent" className="mt-6 text-center">
          <h2 id="posting-title" className="text-2xl font-black tracking-tight">
            Claim {claim.claim_id} is on its way
          </h2>
          <p className="text-graphite mt-1 text-sm">
            It's in the claims team's tray. Opening your claim now.
          </p>
        </div>
        <Button ref={skip} variant="ghost" className="mt-4 underline" onClick={finish}>
          Go to my claim now
        </Button>
      </div>
    </div>
  )
}
