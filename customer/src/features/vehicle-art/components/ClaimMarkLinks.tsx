import { useRef } from 'react'
import { useNavigate } from 'react-router'
import { gsap, MOTION_OK, useGSAP } from '@/shared/lib/motion'
import type { PlacedMark } from '../claim-marks'

type Props = {
  marks: readonly PlacedMark[]
  /** Size of one stroke unit in drawing units, so marks scale with the drawing. */
  unit: number
  activeClaimId?: string | null
  onActivate?: (claimId: string | null) => void
}

const RING_UNITS = 11
const DOT_UNITS = 3.2
const LABEL_UNITS = 12

/**
 * One link per open claim, pinned to the part of the vehicle it concerns.
 * Hovering or focusing a mark tells the page which claim it is, so the
 * matching ticket can light up too.
 */
export function ClaimMarkLinks({ marks, unit, activeClaimId, onActivate }: Props) {
  const root = useRef<SVGGElement>(null)
  const navigate = useNavigate()
  useGSAP(
    () => {
      const media = gsap.matchMedia()
      media.add(MOTION_OK, () => {
        gsap.fromTo(
          '.mark-pulse',
          { scale: 1, opacity: 0.8, transformOrigin: '50% 50%' },
          { scale: 2.4, opacity: 0, duration: 1.8, repeat: -1, stagger: 0.4, ease: 'expo.out' },
        )
      })
      return () => media.revert()
    },
    { scope: root, dependencies: [marks.length], revertOnUpdate: true },
  )
  return (
    <g ref={root} className="claim-marks">
      {marks.map((mark) => (
        <a
          key={mark.claimId}
          href={mark.href}
          aria-label={mark.label}
          className="claim-mark"
          data-type={mark.type}
          data-active={mark.claimId === activeClaimId ? '' : undefined}
          onClick={(event) => {
            event.preventDefault()
            void navigate(mark.href, { viewTransition: true })
          }}
          onPointerEnter={() => onActivate?.(mark.claimId)}
          onPointerLeave={() => onActivate?.(null)}
          onFocus={() => onActivate?.(mark.claimId)}
          onBlur={() => onActivate?.(null)}
        >
          <circle className="mark-pulse" cx={mark.x} cy={mark.y} r={RING_UNITS * unit} />
          <circle
            className="mark-ring"
            cx={mark.x}
            cy={mark.y}
            r={RING_UNITS * unit}
            strokeWidth={1.4 * unit}
          />
          <circle className="mark-dot" cx={mark.x} cy={mark.y} r={DOT_UNITS * unit} />
          <text
            className="mark-label"
            x={mark.x + (RING_UNITS + 5) * unit}
            y={mark.y + LABEL_UNITS * 0.35 * unit}
            fontSize={LABEL_UNITS * unit}
          >
            {mark.claimId}
          </text>
        </a>
      ))}
    </g>
  )
}
