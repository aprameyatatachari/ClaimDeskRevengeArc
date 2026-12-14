import { useRef } from 'react'
import { CLAIM_TYPE_LABELS, formatInr } from '@claimdesk/shared/format'

import { gsap, MOTION_OK, useGSAP } from '@/shared/lib/motion'

import type { SceneProps } from './posting-scene'

/** The claim folds in half, becomes a paper plane, wobbles once and flies off the screen. */
export function PaperPlaneScene({ claim, onLanded }: SceneProps) {
  const stage = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const media = gsap.matchMedia()
      media.add(MOTION_OK, () => {
        gsap.set('[data-part="plane"]', { opacity: 0, scale: 0.5 })
        gsap.set('[data-part="trail"]', { opacity: 0, x: 0 })
        gsap
          .timeline({ onComplete: onLanded })
          .from('[data-part="sheet"]', { y: 24, opacity: 0, duration: 0.35, ease: 'power2.out' })
          .to(
            '[data-part="left"]',
            { rotationY: 180, duration: 0.45, ease: 'power2.inOut' },
            '+=0.25',
          )
          .to('[data-part="sheet"]', {
            scale: 0.5,
            rotation: -10,
            duration: 0.25,
            ease: 'power2.in',
          })
          .to('[data-part="sheet"]', { opacity: 0, duration: 0.12 })
          .to(
            '[data-part="plane"]',
            { opacity: 1, scale: 1, duration: 0.3, ease: 'back.out(2)' },
            '<',
          )
          .to('[data-part="plane"]', { y: -8, rotation: -4, duration: 0.22, yoyo: true, repeat: 1 })
          .to('[data-part="plane"]', {
            keyframes: [
              { x: -40, y: 24, rotation: 10, duration: 0.3, ease: 'sine.inOut' },
              { x: 160, y: -110, rotation: -16, duration: 0.45, ease: 'sine.inOut' },
              { x: 720, y: -480, rotation: -26, scale: 0.5, duration: 0.6, ease: 'power2.in' },
            ],
          })
          .to(
            '[data-part="trail"]',
            { opacity: 1, x: -24, duration: 0.2, stagger: 0.08, yoyo: true, repeat: 1 },
            '<0.3',
          )
      })
    },
    { scope: stage },
  )

  return (
    <div ref={stage} data-scene="plane" className="absolute inset-0 [perspective:900px]">
      <div
        data-part="sheet"
        className="absolute top-16 left-1/2 h-40 w-64 -translate-x-1/2 [transform-style:preserve-3d]"
      >
        <div
          data-part="left"
          className="bg-paper border-ink absolute inset-y-0 left-0 z-10 w-1/2 origin-right border-2 border-r-0 p-3 [transform-style:preserve-3d]"
        >
          <div className="[backface-visibility:hidden]">
            <p className="text-graphite text-xs font-bold tracking-[0.06em] uppercase">To</p>
            <p className="text-sm font-bold">The claims team</p>
            <p className="mt-2 text-lg font-black tracking-tight">{claim.claim_id}</p>
          </div>
        </div>
        <div className="bg-paper border-ink absolute inset-y-0 right-0 w-1/2 border-2 border-l-0 p-3">
          {/* The fold line down the middle of the sheet. */}
          <div className="border-ink absolute inset-y-0 left-0 border-l-2 border-dashed" />
          <p className="font-bold">{CLAIM_TYPE_LABELS[claim.claim_type]}</p>
          <p className="text-graphite text-sm">{formatInr(claim.estimated_payable_inr)}</p>
        </div>
      </div>

      <div className="absolute top-20 left-1/2 w-44 -translate-x-1/2">
        <svg data-part="plane" viewBox="0 0 120 60" className="w-full overflow-visible">
          <path
            d="M4 34 L116 6 L44 40 Z"
            fill="var(--paper)"
            stroke="var(--ink)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M44 40 L116 6 L54 56 Z"
            fill="var(--marker)"
            stroke="var(--ink)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <g data-part="trail" stroke="var(--ink)" strokeWidth="2" strokeLinecap="square">
            <line x1="-30" y1="30" x2="-8" y2="30" />
          </g>
          <g data-part="trail" stroke="var(--ink)" strokeWidth="2" strokeLinecap="square">
            <line x1="-24" y1="42" x2="-4" y2="42" />
          </g>
        </svg>
      </div>
    </div>
  )
}
