import { useRef } from 'react'
import { CLAIM_TYPE_LABELS, formatInr } from '@claimdesk/shared/format'

import { gsap, MOTION_OK, useGSAP } from '@/shared/lib/motion'

import type { SceneProps } from './posting-scene'

/** The claim folds into a letter, goes into an envelope and drops into the ClaimDesk letterbox. */
export function LetterboxScene({ claim, onLanded }: SceneProps) {
  const stage = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const media = gsap.matchMedia()
      media.add(MOTION_OK, () => {
        // The envelope sits just in front of the folded flaps; its flap starts open.
        gsap.set('[data-part="envelope"]', { z: 6 })
        gsap.set('[data-part="flap"]', { rotationX: -180 })
        const timeline = gsap.timeline({ onComplete: onLanded })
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
      })
    },
    { scope: stage },
  )

  return (
    <div ref={stage} data-scene="letterbox" className="absolute inset-0 [perspective:900px]">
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
          {claim.estimated_payable_inr != null && !claim.payout_pending ? (
            <p className="text-graphite text-sm">
              Estimate {formatInr(claim.estimated_payable_inr)}
            </p>
          ) : null}
        </div>
        <div
          data-part="bottom"
          className="bg-paper border-ink absolute inset-x-0 top-40 h-20 origin-top border-2 border-t-0 p-3 [transform-style:preserve-3d]"
        >
          <p className="text-graphite text-xs [backface-visibility:hidden]">
            Track the next step on your claim ticket.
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
        <div className="bg-paper-2 border-ink h-28 border-2 px-4 pt-3">
          <div className="bg-ink mx-auto h-2.5 w-44" />
          <p className="mt-4 text-center text-xs font-black tracking-[0.18em] uppercase">
            ClaimDesk post
          </p>
        </div>
        <div className="bg-ink mx-auto h-6 w-4" />
      </div>
    </div>
  )
}
