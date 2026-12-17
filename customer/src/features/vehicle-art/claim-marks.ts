import type { ClaimType } from '@claimdesk/shared/api-types'
import type { VehicleDrawing } from './vehicle-geometry'

/** An open claim to mark on the vehicle drawing. */
export type ClaimMark = {
  claimId: string
  type: ClaimType
  /** Read out for the mark's link, e.g. "CL-0118, theft: get the repair done". */
  label: string
  href: string
}

/** Where on the vehicle each kind of claim shows, as shares of its length and height. */
const ANCHORS: Record<ClaimType, { along: number; up: number }> = {
  accident: { along: 0.94, up: 0.42 },
  glass: { along: 0.6, up: 0.8 },
  flood: { along: 0.1, up: 0.36 },
  theft: { along: 0.42, up: 1.06 },
}
/** Two-wheelers have no windows: a glass claim marks the headlamp and screen. */
const BIKE_GLASS = { along: 0.86, up: 0.8 }
/** Repeat claims of one kind step back along the vehicle so their marks don't stack. */
const REPEAT_STEP = 0.2

export type PlacedMark = ClaimMark & { x: number; y: number }

/**
 * Pins each claim to the part of the vehicle it concerns: the front corner for
 * accident damage, the windscreen for glass, the sills for flood water and the
 * roof for theft.
 */
export function placeMarks(drawing: VehicleDrawing, marks: readonly ClaimMark[]): PlacedMark[] {
  const { left, right, top } = drawing.extent
  const length = right - left
  const height = drawing.groundY - top
  const seen = new Map<ClaimType, number>()
  return marks.map((mark) => {
    const repeat = seen.get(mark.type) ?? 0
    seen.set(mark.type, repeat + 1)
    const isBikeGlass = mark.type === 'glass' && drawing.glass.length === 0
    const anchor = isBikeGlass ? BIKE_GLASS : ANCHORS[mark.type]
    return {
      ...mark,
      x: left + (anchor.along - repeat * REPEAT_STEP) * length,
      y: drawing.groundY - anchor.up * height,
    }
  })
}

/** Height of the flood waterline above the road, in drawing units. */
export function waterlineY(drawing: VehicleDrawing) {
  return drawing.groundY - (drawing.groundY - drawing.extent.top) * ANCHORS.flood.up
}
