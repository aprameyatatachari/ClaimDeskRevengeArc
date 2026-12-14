import { useRef } from 'react'

import { gsap, MOTION_OK, useGSAP } from '@/shared/lib/motion'

import { ClaimSheet } from './ClaimSheet'
import type { SceneProps } from './posting-scene'

/**
 * Old-office pneumatic post: the claim rolls up into a capsule, drops into the station and is
 * sucked up the tube to the claims team.
 */
export function TubeScene({ claim, onLanded }: SceneProps) {
  const stage = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const media = gsap.matchMedia()
      media.add(MOTION_OK, () => {
        gsap.set('[data-part="capsule"]', { opacity: 0, y: 0 })
        gsap.set('[data-part="lamp"]', { opacity: 0 })
        gsap
          .timeline({ onComplete: onLanded })
          .from('[data-part="sheet"]', { y: 24, opacity: 0, duration: 0.35, ease: 'power2.out' })
          .to(
            '[data-part="sheet"]',
            { scaleX: 0.16, duration: 0.45, ease: 'power2.inOut' },
            '+=0.3',
          )
          .to('[data-part="sheet"]', { opacity: 0, duration: 0.15 })
          .to('[data-part="capsule"]', { opacity: 1, duration: 0.15 }, '<')
          .to('[data-part="capsule"]', { y: 190, duration: 0.5, ease: 'bounce.out' })
          .to('[data-part="lamp"]', { opacity: 1, duration: 0.12, yoyo: true, repeat: 3 })
          .to('[data-part="capsule"]', { y: -760, duration: 0.45, ease: 'power4.in' })
          .to('[data-part="tube"]', { x: 2, duration: 0.04, yoyo: true, repeat: 5 }, '<0.2')
      })
    },
    { scope: stage },
  )

  return (
    <div ref={stage} data-scene="tube" className="absolute inset-0">
      <div
        data-part="tube"
        className="bg-sky/40 border-ink absolute bottom-28 left-1/2 h-[60rem] w-20 -translate-x-1/2 border-x-2"
      />
      <div data-part="sheet" className="absolute top-6 left-1/2 z-10 w-64 -translate-x-1/2">
        <ClaimSheet claim={claim} />
      </div>
      <div
        data-part="capsule"
        className="bg-sky border-ink absolute top-8 left-1/2 z-10 grid h-32 w-14 -translate-x-1/2 place-items-center rounded-full border-2"
      >
        <span className="bg-ink text-paper px-1 text-[0.625rem] font-bold [writing-mode:vertical-rl]">
          {claim.claim_id}
        </span>
      </div>
      <div className="absolute bottom-0 left-1/2 z-20 w-72 -translate-x-1/2">
        <div className="bg-marker border-ink flex h-28 items-center justify-between border-2 px-4">
          <p className="text-xs font-black tracking-[0.18em] uppercase">
            Express to
            <br />
            claims team
          </p>
          <div className="border-ink bg-paper relative size-6 rounded-full border-2">
            <div data-part="lamp" className="bg-mint absolute inset-0.5 rounded-full" />
          </div>
        </div>
      </div>
    </div>
  )
}
