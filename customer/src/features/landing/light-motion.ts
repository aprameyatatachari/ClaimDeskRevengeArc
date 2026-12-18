import { HEADLAMP, type Point } from '@claimdesk/shared/art/headlamp'

type Box = { left: number; top: number; width: number; height: number }

/** How long the lamp takes to warm up when the live light first appears. */
export const WARM_UP_MS = 720
/** Light level the lamp starts warming from, so the switch from still art to live light is soft. */
const WARM_UP_FROM = 0.3
/** How quickly the light catches up with the pointer: higher is snappier. */
const FOLLOW_RATE_PER_SECOND = 7

/**
 * Map a pointer position on screen to the headlamp drawing's view box, given where the
 * drawing sits on screen. Points outside the drawing are kept, so the light can sit off the lamp.
 */
export function toArtPoint(clientX: number, clientY: number, art: Box): Point {
  return {
    x: ((clientX - art.left) / art.width) * HEADLAMP.desktop.width,
    y: ((clientY - art.top) / art.height) * HEADLAMP.desktop.height,
  }
}

/**
 * Where the light rests while nobody is pointing at the lamp: a slow loop above and to the
 * left of the main reflector, as if a passing car's lights were sweeping across it.
 */
export function idleLightAt(elapsedSeconds: number): Point {
  const { x, y } = HEADLAMP.reflector
  return {
    x: x - 120 + Math.cos(elapsedSeconds * 0.42) * 220,
    y: y - 90 + Math.sin(elapsedSeconds * 0.61) * 120,
  }
}

/**
 * Move the light part of the way towards its target. The step depends on elapsed time,
 * not on frame count, so a slow frame does not make the light lag behind.
 */
export function followLight(current: Point, target: Point, elapsedSeconds: number): Point {
  const share = 1 - Math.exp(-FOLLOW_RATE_PER_SECOND * Math.max(elapsedSeconds, 0))
  return {
    x: current.x + (target.x - current.x) * share,
    y: current.y + (target.y - current.y) * share,
  }
}

/** The lamp's brightness while it warms up: eases out from a soft start to full, then holds. */
export function warmUpLevel(elapsedMs: number): number {
  const progress = Math.min(Math.max(elapsedMs / WARM_UP_MS, 0), 1)
  const eased = 1 - (1 - progress) ** 3
  return WARM_UP_FROM + (1 - WARM_UP_FROM) * eased
}
