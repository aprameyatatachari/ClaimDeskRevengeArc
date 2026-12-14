import { useRef } from 'react'

import { gsap, MOTION_OK, useGSAP } from '@/shared/lib/motion'

import { ClaimSheet } from './ClaimSheet'
import type { SceneProps } from './posting-scene'

/** A rubber stamp thumps "Received" onto the claim, then it slides into the claims team's tray. */
export function StampScene({ claim, onLanded }: SceneProps) {
  const stage = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const media = gsap.matchMedia()
      media.add(MOTION_OK, () => {
        gsap.set('[data-part="stamp"]', { y: -360 })
        gsap.set('[data-part="mark"]', { opacity: 0, scale: 1.6 })
        gsap
          .timeline({ onComplete: onLanded })
          .from('[data-part="sheet"]', { y: 24, opacity: 0, duration: 0.35, ease: 'power2.out' })
          .to('[data-part="stamp"]', { y: 0, duration: 0.35, ease: 'power3.in' }, '+=0.25')
          .to('[data-part="sheet"]', { scale: 0.97, duration: 0.06, yoyo: true, repeat: 1 })
          .to('[data-part="mark"]', { opacity: 1, scale: 1, duration: 0.12 }, '<')
          .to('[data-part="stamp"]', { y: -360, duration: 0.4, ease: 'power2.out' }, '+=0.15')
          .to('[data-part="sheet"]', {
            y: 230,
            scale: 0.6,
            rotation: -3,
            duration: 0.55,
            ease: 'power2.inOut',
          })
          .to('[data-part="tray"]', { y: 4, duration: 0.08, yoyo: true, repeat: 1 }, '-=0.05')
      })
    },
    { scope: stage },
  )

  return (
    <div ref={stage} data-scene="stamp" className="absolute inset-0">
      <div data-part="sheet" className="absolute top-14 left-1/2 z-10 w-64 -translate-x-1/2">
        <ClaimSheet claim={claim} className="h-40" />
        <p
          data-part="mark"
          className="border-ink absolute right-3 bottom-4 -rotate-6 border-4 border-double px-2 py-0.5 text-sm font-black tracking-[0.12em] uppercase"
        >
          Received
        </p>
      </div>
      <div
        data-part="stamp"
        className="absolute top-0 left-1/2 z-20 flex w-36 -translate-x-1/2 flex-col items-center"
      >
        <div className="bg-ink size-10 rounded-full" />
        <div className="bg-ink h-14 w-5" />
        <div className="bg-ink border-marker h-6 w-36 border-b-4" />
      </div>
      <div data-part="tray" className="absolute bottom-0 left-1/2 z-20 w-72 -translate-x-1/2">
        <div className="bg-sky border-ink grid h-20 place-items-center border-2">
          <p className="text-xs font-black tracking-[0.18em] uppercase">Claims team · In</p>
        </div>
      </div>
    </div>
  )
}
