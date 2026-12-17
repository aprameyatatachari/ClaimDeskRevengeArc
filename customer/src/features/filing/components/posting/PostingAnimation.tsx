import { useEffect, useRef, useState, type ComponentType } from 'react'

import { Button } from '@/shared/ui/button'
import { gsap, MOTION_OK, useGSAP } from '@/shared/lib/motion'

import { LetterboxScene } from './LetterboxScene'
import { PaperPlaneScene } from './PaperPlaneScene'
import {
  pickScene,
  readLastScene,
  rememberScene,
  type PostedClaim,
  type SceneId,
  type SceneProps,
} from './posting-scene'
import { StampScene } from './StampScene'
import { TubeScene } from './TubeScene'

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'
/** How long the "on its way" message stays up when motion is reduced, before moving on. */
const REDUCED_HOLD_SECONDS = 1.2
/** How long the message stays up after the claim lands, before the claim page opens. */
const LANDED_HOLD_SECONDS = 0.7

const SCENES: Record<SceneId, ComponentType<SceneProps>> = {
  letterbox: LetterboxScene,
  plane: PaperPlaneScene,
  tube: TubeScene,
  stamp: StampScene,
}

type Props = {
  claim: PostedClaim
  onDone: () => void
  /** Show this scene instead of a random one. */
  scene?: SceneId
}

/**
 * Shown right after a claim is filed: the claim travels to the claims team in one of a few
 * scenes, picked at random and never the same twice in a row. Calls `onDone` once the claim has
 * landed, or straight away when the customer chooses to skip.
 */
export function PostingAnimation({ claim, onDone, scene: chosenScene }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const skip = useRef<HTMLButtonElement>(null)
  const sent = useRef<HTMLDivElement>(null)
  const finished = useRef(false)
  const [scene] = useState(() => chosenScene ?? pickScene(readLastScene(), Math.random))
  const Scene = SCENES[scene]

  const finish = () => {
    if (finished.current) return
    finished.current = true
    onDone()
  }

  useEffect(() => {
    rememberScene(scene)
  }, [scene])

  useEffect(() => {
    skip.current?.focus()
  }, [])

  useGSAP(
    () => {
      const media = gsap.matchMedia()
      media.add(MOTION_OK, () => {
        gsap.set('[data-part="sent"]', { opacity: 0, y: 8 })
      })
      media.add(REDUCED_MOTION, () => {
        gsap.delayedCall(REDUCED_HOLD_SECONDS, finish)
      })
    },
    { scope: root },
  )

  const onLanded = () => {
    gsap.to(sent.current, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' })
    gsap.delayedCall(LANDED_HOLD_SECONDS, finish)
  }

  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-labelledby="posting-title"
      className="bg-paper-2 fixed inset-0 z-50 grid place-items-center overflow-hidden px-4"
    >
      <div className="flex w-full max-w-sm flex-col items-center">
        <div
          aria-hidden="true"
          className="relative h-[min(27rem,62dvh)] w-full motion-reduce:hidden"
        >
          <Scene claim={claim} onLanded={onLanded} />
        </div>
        <div ref={sent} data-part="sent" className="mt-6 text-center">
          <h2 id="posting-title" className="text-2xl font-black tracking-tight">
            Claim {claim.claim_id} is on its way
          </h2>
          <p className="text-graphite mt-1 text-sm">
            It's with the claims team now. Opening your claim.
          </p>
        </div>
        <Button ref={skip} className="mt-4" onClick={finish}>
          Go to my claim now
        </Button>
      </div>
    </div>
  )
}
