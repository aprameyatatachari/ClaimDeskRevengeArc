/** Size of the night-drive photograph, which the headlight overlay shares as its viewBox. */
export const ROAD_VIEWBOX = { width: 1672, height: 941 } as const

/**
 * The centre of the lit road in the photograph, from the far bend under the ridge
 * to the near corner at the bottom edge, so a car on it drives towards the camera.
 */
export const ROAD_PATH =
  'M767 284 C716 297 740 315 789 325 C848 340 987 346 1070 378 C1151 409 1087 429 1003 463 C921 495 884 529 985 556 C1113 589 1321 596 1426 651 C1567 726 1438 805 1298 864 C1217 900 1156 920 1096 947'

const FAR_HEAD_SCALE = 0.7
const NEAR_HEAD_GROWTH = 1.9

/**
 * Dash values that light only the stretch of road just behind the headlights.
 *
 * @param headDistance - How far along the road the car is, in viewBox units.
 * @param tailLength - How much road behind the car stays lit.
 * @param routeLength - Total length of the road path.
 * @returns `stroke-dasharray` and `stroke-dashoffset` values for the tail path.
 */
export function trailDash(headDistance: number, tailLength: number, routeLength: number) {
  return {
    dasharray: `${tailLength} ${routeLength + tailLength}`,
    dashoffset: tailLength - headDistance,
  }
}

/**
 * Size of the headlights at a point in the drive. Perspective makes the car grow
 * slowly in the distance and quickly as it reaches the camera.
 *
 * @param progress - Drive progress from 0 (far bend) to 1 (bottom of the frame).
 */
export function headScale(progress: number) {
  return FAR_HEAD_SCALE + progress ** 2 * NEAR_HEAD_GROWTH
}

type FollowPanOptions = {
  /** Horizontal position of the car within the photograph, from 0 to 1. */
  headFraction: number
  /** Rendered width of the photograph. */
  imageWidth: number
  /** Width of the visible scene. */
  viewportWidth: number
}

/**
 * Horizontal shift that keeps the car in view when the photograph is wider than
 * the screen, without ever revealing an edge of the photograph.
 */
export function followPan({ headFraction, imageWidth, viewportWidth }: FollowPanOptions) {
  const limit = (imageWidth - viewportWidth) / 2
  if (limit <= 0) return 0
  const centred = -(headFraction - 0.5) * imageWidth
  return Math.min(limit, Math.max(-limit, centred))
}
