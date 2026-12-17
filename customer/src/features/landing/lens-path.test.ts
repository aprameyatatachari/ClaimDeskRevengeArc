import { HEADLAMP, ridgePoint } from '@claimdesk/shared/art/headlamp'

import { buildGlintPath, mapArtPoint, pointAlong, RIDGE_SPAN } from './lens-path'

const origin = { left: 0, top: 0, width: 1440, height: 2000 }
// The desktop crop drawn at half size, 700px from the left edge of the overlay.
const art = { left: 700, top: 80, width: 600, height: 480 }
const ruleStart = { x: 780, y: 1310 }

describe('mapArtPoint', () => {
  it('scales view-box units into the drawn box', () => {
    expect(mapArtPoint({ x: HEADLAMP.desktop.width, y: 0 }, art, origin)).toEqual({
      x: 1300,
      y: 80,
    })
  })

  it('measures from the overlay, not the page', () => {
    const shifted = { ...origin, left: 100, top: 40 }
    expect(mapArtPoint({ x: 0, y: 0 }, art, shifted)).toEqual({ x: 600, y: 40 })
  })
})

describe('buildGlintPath', () => {
  const path = buildGlintPath(art, origin, ruleStart)

  it('starts on the lens ridge', () => {
    expect(pointAlong(path, 0)).toEqual(mapArtPoint(ridgePoint(RIDGE_SPAN.from), art, origin))
  })

  it('lands exactly on the left end of the total rule', () => {
    const end = pointAlong(path, 1)
    expect(Math.abs(end.x - ruleStart.x)).toBeLessThan(2)
    expect(Math.abs(end.y - ruleStart.y)).toBeLessThan(2)
  })

  it('moves forward monotonically along the route', () => {
    const distances = path.distances
    expect(
      distances.every((distance, index) => index === 0 || distance >= distances[index - 1]),
    ).toBe(true)
  })

  it('clamps fractions outside 0 to 1', () => {
    expect(pointAlong(path, -1)).toEqual(pointAlong(path, 0))
    expect(pointAlong(path, 2)).toEqual(pointAlong(path, 1))
  })
})
