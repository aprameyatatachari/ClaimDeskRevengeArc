import { useRef, type CSSProperties } from 'react'
import { gsap, MOTION_OK, useGSAP } from '@/shared/lib/motion'
import { JOURNEY_STAGES, journeyStage } from '../claim-journey'
import type { CustomerStatusKey } from '../types'

const LAST_STAGE = JOURNEY_STAGES.length - 1

/**
 * A claim's progress as a short stretch of lit road, Filed to Paid, with a
 * headlight at the current stage. It glides there once when the ticket appears.
 */
export function ClaimRoad({ status }: { status: CustomerStatusKey }) {
  const root = useRef<HTMLDivElement>(null)
  const { index, leftRoad } = journeyStage(status)
  useGSAP(
    () => {
      if (leftRoad) return
      const media = gsap.matchMedia()
      media.add(MOTION_OK, () => {
        const head = root.current?.querySelector<HTMLElement>('.claim-road-head')
        const travel = head?.offsetLeft ?? 0
        gsap
          .timeline({ defaults: { duration: 1.1, ease: 'expo.out' }, delay: 0.25 })
          .from('.claim-road-lit', { scaleX: 0, transformOrigin: '0 50%' }, 0)
          .from(head ?? [], { x: -travel }, 0)
      })
      return () => media.revert()
    },
    { scope: root, dependencies: [status], revertOnUpdate: true },
  )
  const progress = leftRoad ? 0 : index / LAST_STAGE
  return (
    <div
      ref={root}
      className="claim-road"
      data-left-road={leftRoad ? '' : undefined}
      style={{ '--road-progress': progress } as CSSProperties}
    >
      <p className="sr-only">
        {leftRoad
          ? 'This claim has ended.'
          : `Stage ${index + 1} of ${JOURNEY_STAGES.length}: ${JOURNEY_STAGES[index]}.`}
      </p>
      <div className="claim-road-track" aria-hidden="true">
        <span className="claim-road-lit" />
        {JOURNEY_STAGES.map((stage, stageIndex) => (
          <span
            key={stage}
            className="claim-road-stop"
            data-state={
              leftRoad
                ? 'ahead'
                : stageIndex < index
                  ? 'passed'
                  : stageIndex === index
                    ? 'current'
                    : 'ahead'
            }
            data-edge={stageIndex === 0 ? 'start' : stageIndex === LAST_STAGE ? 'end' : undefined}
            style={{ '--stop': stageIndex / LAST_STAGE } as CSSProperties}
          >
            <span className="claim-road-label">{stage}</span>
          </span>
        ))}
        {leftRoad ? null : <span className="claim-road-head" />}
      </div>
    </div>
  )
}
