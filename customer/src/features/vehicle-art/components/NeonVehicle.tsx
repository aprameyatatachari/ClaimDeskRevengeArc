import { useRef } from 'react'
import { gsap, MOTION_OK, useGSAP } from '@/shared/lib/motion'
import { placeMarks, waterlineY, type ClaimMark } from '../claim-marks'
import { drawingFor } from '../vehicle-drawings'
import { ClaimMarkLinks } from './ClaimMarkLinks'

type Props = {
  /** The policy's vehicle, e.g. "Maruti Dzire". Picks the drawing. */
  makeModel: string
  /** Open claims to mark on the vehicle. */
  marks?: readonly ClaimMark[]
  activeClaimId?: string | null
  onActivate?: (claimId: string | null) => void
  className?: string
}

/** Stroke widths below are tuned for a drawing 400 units wide. */
const REFERENCE_WIDTH = 400
const CORE_STROKE = 1.6
const GLOW_STROKE = 5
const GLOW_BLUR = 5
const WAVE_LENGTH_UNITS = 34
const WAVE_HEIGHT_UNITS = 3

/**
 * A wave across the drawing, one wavelength wider than the view so it can loop,
 * as its crest line and as the water filled beneath it down to the road.
 */
function waveShapes(fromX: number, toX: number, y: number, groundY: number, unit: number) {
  const length = WAVE_LENGTH_UNITS * unit
  const rise = WAVE_HEIGHT_UNITS * unit
  const start = fromX - length
  let crest = `M${start} ${y}`
  let end = start
  while (end < toX + length) {
    crest += ` q${length / 4} ${-rise} ${length / 2} 0 t${length / 2} 0`
    end += length
  }
  return { crest, water: `${crest} L${end} ${groundY} L${start} ${groundY} Z` }
}

/**
 * The customer's own vehicle as neon-red line art, drawn from the real model's
 * proportions, with their open claims marked on it: glass lights the windows,
 * flood water rises over the sills, a stolen vehicle turns to a ghost outline.
 */
export function NeonVehicle({
  makeModel,
  marks = [],
  activeClaimId,
  onActivate,
  className,
}: Props) {
  const root = useRef<SVGSVGElement>(null)
  const { drawing, exact } = drawingFor(makeModel)
  const [x, y, width, height] = drawing.viewBox
  const unit = width / REFERENCE_WIDTH
  const placed = placeMarks(drawing, marks)
  const has = (type: ClaimMark['type']) => marks.some((mark) => mark.type === type)
  const activeType = marks.find((mark) => mark.claimId === activeClaimId)?.type
  const wave = has('flood')
    ? waveShapes(x, x + width, waterlineY(drawing), drawing.groundY, unit)
    : null
  useGSAP(
    () => {
      const svg = root.current
      const media = gsap.matchMedia()
      media.add(MOTION_OK, () => {
        gsap
          .timeline({ defaults: { ease: 'power2.inOut' } })
          .from('.neon-stroke', { strokeDashoffset: 1, duration: 1.6, stagger: 0.04 })
          .from('.neon-glow', { opacity: 0, duration: 0.5, ease: 'power1.out' }, 1)
          // One stutter as the tube catches, then steady.
          .to('.neon-lit', { opacity: 0.35, duration: 0.05, repeat: 3, yoyo: true }, 1.4)
          .call(() => svg?.setAttribute('data-drawn', ''))
        gsap.to('.neon-wave', {
          x: WAVE_LENGTH_UNITS * unit,
          duration: 2.6,
          repeat: -1,
          ease: 'none',
        })
      })
      media.add('(prefers-reduced-motion: reduce)', () => svg?.setAttribute('data-drawn', ''))
      return () => media.revert()
    },
    { scope: root, dependencies: [makeModel], revertOnUpdate: true },
  )
  const strokes = (
    <>
      {drawing.wheels.map(({ cx, cy, r, rim }) => (
        <g key={`${cx}-${cy}`}>
          <circle className="neon-stroke" pathLength={1} cx={cx} cy={cy} r={r} />
          <circle className="neon-stroke" pathLength={1} cx={cx} cy={cy} r={r * rim} />
        </g>
      ))}
      {drawing.lines.map((line) => (
        <path key={line} className="neon-stroke" pathLength={1} d={line} />
      ))}
      {drawing.glass.map((line) => (
        <path key={line} className="neon-stroke neon-glass" pathLength={1} d={line} />
      ))}
      <path
        className="neon-stroke neon-ground"
        pathLength={1}
        d={`M${x} ${drawing.groundY} L${x + width} ${drawing.groundY}`}
      />
    </>
  )
  return (
    <svg
      ref={root}
      viewBox={`${x} ${y} ${width} ${height}`}
      className={['neon-vehicle', className].filter(Boolean).join(' ')}
      data-vehicle={exact ? makeModel : 'generic'}
      data-ghost={has('theft') ? '' : undefined}
      data-glass-claim={has('glass') ? '' : undefined}
      data-focus={activeType}
      role={placed.length > 0 ? 'group' : undefined}
      aria-label={placed.length > 0 ? 'Your open claims, marked on your vehicle' : undefined}
      aria-hidden={placed.length > 0 ? undefined : true}
      focusable="false"
    >
      <defs>
        <filter id="neon-vehicle-blur" x="-20%" y="-40%" width="140%" height="180%">
          <feGaussianBlur stdDeviation={GLOW_BLUR * unit} />
        </filter>
        <linearGradient id="neon-water-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5fd4ff" stopOpacity="0.28" />
          <stop offset="1" stopColor="#5fd4ff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g className="neon-lit" aria-hidden="true">
        <g className="neon-glow" strokeWidth={GLOW_STROKE * unit} filter="url(#neon-vehicle-blur)">
          {strokes}
        </g>
        <g className="neon-core" strokeWidth={CORE_STROKE * unit}>
          {strokes}
        </g>
      </g>
      {wave ? (
        <g className="neon-water" aria-hidden="true">
          <path className="neon-wave neon-wave-fill" d={wave.water} />
          <path
            className="neon-wave neon-wave-crest"
            d={wave.crest}
            strokeWidth={CORE_STROKE * unit}
          />
        </g>
      ) : null}
      {placed.length > 0 ? (
        <ClaimMarkLinks
          marks={placed}
          unit={unit}
          activeClaimId={activeClaimId}
          onActivate={onActivate}
        />
      ) : null}
    </svg>
  )
}
