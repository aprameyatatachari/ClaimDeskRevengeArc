import { HEADLAMP, ridgePoint, type Point } from '@claimdesk/shared/art/headlamp'

type Box = { left: number; top: number; width: number; height: number }

/** The stretch of lens ridge the reflection travels before it leaves the glass. */
export const RIDGE_SPAN = { from: 0.1, to: 0.62 } as const
const RIDGE_SAMPLES = 48

/** Map a point in the headlamp's view box into a box drawn at `art`, relative to `origin`. */
export function mapArtPoint(point: Point, art: Box, origin: Box): Point {
  return {
    x: art.left - origin.left + (point.x / HEADLAMP.desktop.width) * art.width,
    y: art.top - origin.top + (point.y / HEADLAMP.desktop.height) * art.height,
  }
}

export type GlintPath = {
  points: Point[]
  /** Distance from the start to each point. */
  distances: number[]
  length: number
}

/**
 * The reflection's route in overlay coordinates: a shallow curve along the lens ridge,
 * then a straight segment that ends exactly on the left end of the receipt's total rule.
 * Sampled once per layout refresh, so scrolling never measures layout.
 */
export function buildGlintPath(art: Box, origin: Box, ruleStart: Point): GlintPath {
  const points: Point[] = []
  for (let index = 0; index <= RIDGE_SAMPLES; index += 1) {
    const t = RIDGE_SPAN.from + ((RIDGE_SPAN.to - RIDGE_SPAN.from) * index) / RIDGE_SAMPLES
    points.push(mapArtPoint(ridgePoint(t), art, origin))
  }
  points.push(ruleStart)
  const distances = [0]
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1]
    const current = points[index]
    distances.push(
      distances[index - 1] + Math.hypot(current.x - previous.x, current.y - previous.y),
    )
  }
  return { points, distances, length: distances[distances.length - 1] }
}

/** The point a fraction (0 to 1) of the way along a sampled path. */
export function pointAlong(path: GlintPath, fraction: number): Point {
  const target = Math.min(Math.max(fraction, 0), 1) * path.length
  const index = path.distances.findIndex((distance) => distance >= target)
  if (index <= 0) return path.points[Math.max(index, 0)]
  const start = path.distances[index - 1]
  const span = path.distances[index] - start || 1
  const ratio = (target - start) / span
  const from = path.points[index - 1]
  const to = path.points[index]
  return { x: from.x + (to.x - from.x) * ratio, y: from.y + (to.y - from.y) * ratio }
}
