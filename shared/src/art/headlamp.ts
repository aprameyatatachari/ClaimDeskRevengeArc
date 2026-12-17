import desktopCrop from './headlamp-desktop.svg'
import phoneCrop from './headlamp-phone.svg'

/**
 * The geometry of the headlamp drawing that the landing scene measures against.
 * Mirrors shared/scripts/generate-headlamp.mjs; headlamp.test.ts keeps them in step.
 */
export const HEADLAMP = {
  desktop: { src: desktopCrop, width: 1200, height: 960 },
  phone: { src: phoneCrop, width: 1080, height: 400 },
  /** Centre of the main reflector, where the ignition settles. */
  reflector: { x: 760, y: 445 },
  /** The lens ridge the reflection travels along, as one cubic Bézier in view-box units. */
  ridge: {
    start: { x: 180, y: 585 },
    control1: { x: 420, y: 640 },
    control2: { x: 780, y: 640 },
    end: { x: 1150, y: 520 },
  },
  /** The lamp's outline. The live light only falls inside it. */
  housing:
    'M150 330C330 190 760 140 1120 170C1170 175 1190 205 1188 250C1180 440 1120 620 990 740C780 850 430 830 230 720C120 660 80 470 150 330Z',
  /** The amber side marker, which warms when the light comes near. */
  amberInsert:
    'M1004 616C1076 546 1126 428 1146 306C1150 288 1172 290 1170 312C1154 452 1104 572 1032 646C1018 660 994 630 1004 616Z',
  /** The two faceted reflector bowls: centre, inner and outer radius, facets per ring. */
  bowls: {
    main: { x: 760, y: 445, inner: 96, outer: 252, facets: 36 },
    side: { x: 395, y: 488, inner: 52, outer: 150, facets: 24 },
  },
  /** Vertical flutes in the clear lens: one every `step` units, each bent by the same S-curve. */
  flutes: { from: 170, step: 17, top: 150, bottom: 860, bend: [14, -12, 4] },
} as const

export type Point = { x: number; y: number }

/** A point on the ridge at `t` (0 to 1), in view-box units. */
export function ridgePoint(t: number): Point {
  const { start, control1, control2, end } = HEADLAMP.ridge
  const u = 1 - t
  const a = u * u * u
  const b = 3 * u * u * t
  const c = 3 * u * t * t
  const d = t * t * t
  return {
    x: a * start.x + b * control1.x + c * control2.x + d * end.x,
    y: a * start.y + b * control1.y + c * control2.y + d * end.y,
  }
}

/** The ridge as the SVG path data the drawing uses. */
export function ridgePathData(): string {
  const { start, control1, control2, end } = HEADLAMP.ridge
  return `M${start.x} ${start.y}C${control1.x} ${control1.y} ${control2.x} ${control2.y} ${end.x} ${end.y}`
}
