import { describe, expect, it } from 'vitest'

import { HEADLAMP } from '@claimdesk/shared/art/headlamp'

import { followLight, idleLightAt, toArtPoint, warmUpLevel, WARM_UP_MS } from './light-motion'

const ART_ON_SCREEN = { left: 100, top: 50, width: 600, height: 480 }

describe('toArtPoint', () => {
  it('maps the drawing’s corners on screen to the corners of its view box', () => {
    expect(toArtPoint(100, 50, ART_ON_SCREEN)).toEqual({ x: 0, y: 0 })
    expect(toArtPoint(700, 530, ART_ON_SCREEN)).toEqual({
      x: HEADLAMP.desktop.width,
      y: HEADLAMP.desktop.height,
    })
  })

  it('keeps a pointer that is off the drawing, so the light can shine from beside it', () => {
    expect(toArtPoint(40, 50, ART_ON_SCREEN).x).toBeLessThan(0)
  })
})

describe('followLight', () => {
  const from = { x: 0, y: 0 }
  const target = { x: 100, y: -50 }

  it('stays put when no time has passed', () => {
    expect(followLight(from, target, 0)).toEqual(from)
  })

  it('moves part of the way, never past the target', () => {
    const step = followLight(from, target, 1 / 60)
    expect(step.x).toBeGreaterThan(0)
    expect(step.x).toBeLessThan(target.x)
    expect(step.y).toBeLessThan(0)
    expect(step.y).toBeGreaterThan(target.y)
  })

  it('covers the same ground in one slow frame as in several quick ones', () => {
    let quick = from
    for (let frame = 0; frame < 4; frame += 1) quick = followLight(quick, target, 1 / 60)
    const slow = followLight(from, target, 4 / 60)
    expect(slow.x).toBeCloseTo(quick.x, 6)
    expect(slow.y).toBeCloseTo(quick.y, 6)
  })

  it('treats a negative time step as no time at all', () => {
    expect(followLight(from, target, -1)).toEqual(from)
  })
})

describe('idleLightAt', () => {
  it('drifts over time and stays near the main reflector', () => {
    const start = idleLightAt(0)
    const later = idleLightAt(3)
    expect(later).not.toEqual(start)
    for (const point of [start, later, idleLightAt(40)]) {
      expect(Math.abs(point.x - HEADLAMP.reflector.x)).toBeLessThan(400)
      expect(Math.abs(point.y - HEADLAMP.reflector.y)).toBeLessThan(250)
    }
  })
})

describe('warmUpLevel', () => {
  it('starts soft, rises, and holds at full once warmed up', () => {
    expect(warmUpLevel(0)).toBeCloseTo(0.3)
    expect(warmUpLevel(WARM_UP_MS / 2)).toBeGreaterThan(warmUpLevel(WARM_UP_MS / 4))
    expect(warmUpLevel(WARM_UP_MS)).toBe(1)
    expect(warmUpLevel(WARM_UP_MS * 5)).toBe(1)
  })

  it('treats time before the start as the start', () => {
    expect(warmUpLevel(-100)).toBeCloseTo(0.3)
  })
})
