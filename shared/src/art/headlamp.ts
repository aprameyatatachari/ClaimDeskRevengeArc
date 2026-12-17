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
