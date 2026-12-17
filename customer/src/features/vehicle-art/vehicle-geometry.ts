/**
 * Geometry for the neon vehicle drawings. Profiles are written in millimetres
 * from a vehicle's published dimensions, x from the rear bumper and y up from
 * the road, so each drawing keeps the real vehicle's proportions.
 */

/** A drawing ready for SVG: y runs down, the road sits at `groundY`. */
export type VehicleDrawing = {
  viewBox: readonly [number, number, number, number]
  groundY: number
  /** The vehicle's own box in drawing units: where claim marks are pinned. */
  extent: { left: number; right: number; top: number }
  wheels: readonly Wheel[]
  lines: readonly string[]
  /** Window openings, kept apart so a glass claim can light them. */
  glass: readonly string[]
}

/** A wheel: the tyre, and the rim as a fraction of the tyre radius. */
export type Wheel = { cx: number; cy: number; r: number; rim: number }

type Point = { x: number; y: number; corner: boolean }

/** Breathing room around a profile, as a share of its length. */
const PADDING_SHARE = 0.03
/** Wheel arches clear the tyre by this much. */
const ARCH_CLEARANCE = 1.16
const CAR_RIM = 0.64
const BIKE_RIM = 0.8

/**
 * Reads a compact point list such as `"60,300! 20,480"`. A trailing `!` marks
 * a sharp corner; every other point is passed through smoothly.
 */
export function parsePoints(list: string): Point[] {
  return list
    .trim()
    .split(/\s+/)
    .map((token) => {
      const corner = token.endsWith('!')
      const [x, y] = token.replace('!', '').split(',').map(Number)
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        throw new Error(`Bad point "${token}" in vehicle profile`)
      }
      return { x, y, corner }
    })
}

const round = (value: number) => Math.round(value * 10) / 10
const at = ({ x, y }: { x: number; y: number }) => `${round(x)} ${round(y)}`

/**
 * A smooth SVG path through the points (Catmull-Rom as cubic Béziers). Corners
 * and the ends of an open path meet their neighbours in straight lines.
 */
export function smoothPath(points: readonly Point[], closed = false): string {
  if (points.length < 2) return ''
  const count = points.length
  const get = (index: number) => points[(index + count) % count]
  const isSharp = (index: number) =>
    get(index).corner || (!closed && (index === 0 || index === count - 1))
  const segments = closed ? count : count - 1
  let path = `M${at(points[0])}`
  for (let index = 0; index < segments; index += 1) {
    const [p0, p1, p2, p3] = [get(index - 1), get(index), get(index + 1), get(index + 2)]
    const c1 = isSharp(index)
      ? { x: p1.x + (p2.x - p1.x) / 3, y: p1.y + (p2.y - p1.y) / 3 }
      : { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 }
    const c2 = isSharp(index + 1)
      ? { x: p2.x - (p2.x - p1.x) / 3, y: p2.y - (p2.y - p1.y) / 3 }
      : { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 }
    path += ` C${at(c1)} ${at(c2)} ${at(p2)}`
  }
  return closed ? `${path} Z` : path
}

/** A full circle as a path, so it can be drawn on like any other line. */
export function circlePath(cx: number, cy: number, r: number) {
  return `M${round(cx - r)} ${round(cy)} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0`
}

/** Published dimensions and hand-placed lines of one car, in millimetres. */
export type CarProfile = {
  /** Overall length and height. */
  size: readonly [number, number]
  /** Rear and front axle positions from the rear bumper. */
  axles: readonly [number, number]
  /** Tyre radius. */
  tyre: number
  /** Height of the body's lower edge between the wheels. */
  sill: number
  /** Outline over the top, from the rear lower corner to the front lower corner. */
  body: string
  /** Window openings, each closed. */
  glass: readonly string[]
  /** Door cuts, creases and lamps, each open. */
  lines: readonly string[]
  /** A spare wheel carried on the tailgate. */
  spare?: { cx: number; cy: number; r: number }
}

/** Two-wheelers are drawn line by line; there is no body shell to cut arches into. */
export type BikeProfile = {
  size: readonly [number, number]
  wheels: readonly { cx: number; r: number }[]
  lines: readonly string[]
  /** Closed shapes such as tanks and fairings. */
  shapes?: readonly string[]
  /** Round lamps, as centre and radius. */
  lamps?: readonly (readonly [number, number, number])[]
  /** Rim as a fraction of the tyre; disc wheels sit lower. */
  rim?: number
}

/** Flips a profile point (y up) into SVG space (y down) for a vehicle `height` tall. */
const flip = (height: number) => (point: Point) => ({ ...point, y: height - point.y })

function frame(length: number, height: number) {
  const pad = length * PADDING_SHARE
  return {
    viewBox: [-pad, -pad, length + 2 * pad, height + 2 * pad] as const,
    groundY: height,
    extent: { left: 0, right: length, top: 0 },
  }
}

/** The body outline plus its lower edge, with an arch cut around each wheel. */
function bodyWithArches(profile: CarProfile) {
  const [, height] = profile.size
  const outline = parsePoints(profile.body).map(flip(height))
  const archRadius = profile.tyre * ARCH_CLEARANCE
  const drop = profile.tyre - profile.sill
  const halfWidth = Math.sqrt(Math.max(0, archRadius ** 2 - drop ** 2))
  const sillY = height - profile.sill
  const arch = (axle: number) =>
    ` L${at({ x: axle + halfWidth, y: sillY })} A${round(archRadius)} ${round(archRadius)} 0 1 0 ${at({ x: axle - halfWidth, y: sillY })}`
  const [rear, front] = profile.axles
  return `${smoothPath(outline)}${arch(front)}${arch(rear)} Z`
}

/** Turns a car profile into a drawing with true-to-life proportions. */
export function drawCar(profile: CarProfile): VehicleDrawing {
  const [length, height] = profile.size
  const toSvg = (list: string) => parsePoints(list).map(flip(height))
  const wheels = profile.axles.map((cx) => ({
    cx,
    cy: height - profile.tyre,
    r: profile.tyre,
    rim: CAR_RIM,
  }))
  const spare = profile.spare
    ? [circlePath(profile.spare.cx, height - profile.spare.cy, profile.spare.r)]
    : []
  return {
    ...frame(length, height),
    wheels,
    lines: [
      bodyWithArches(profile),
      ...profile.lines.map((list) => smoothPath(toSvg(list))),
      ...spare,
    ],
    glass: profile.glass.map((list) => smoothPath(toSvg(list), true)),
  }
}

/** Turns a two-wheeler profile into a drawing with true-to-life proportions. */
export function drawBike(profile: BikeProfile): VehicleDrawing {
  const [length, height] = profile.size
  const toSvg = (list: string) => parsePoints(list).map(flip(height))
  return {
    ...frame(length, height),
    wheels: profile.wheels.map(({ cx, r }) => ({
      cx,
      cy: height - r,
      r,
      rim: profile.rim ?? BIKE_RIM,
    })),
    lines: [
      ...(profile.shapes ?? []).map((list) => smoothPath(toSvg(list), true)),
      ...profile.lines.map((list) => smoothPath(toSvg(list))),
      ...(profile.lamps ?? []).map(([cx, cy, r]) => circlePath(cx, height - cy, r)),
    ],
    glass: [],
  }
}
