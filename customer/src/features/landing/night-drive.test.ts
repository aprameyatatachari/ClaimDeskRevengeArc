import { describe, expect, it } from 'vitest'
import { followPan, headScale, trailDash } from './night-drive'

describe('trailDash', () => {
  it('lights the road from the tail up to the head', () => {
    expect(trailDash(500, 120, 2000)).toEqual({ dasharray: '120 2120', dashoffset: -380 })
  })

  it('lights only the driven part before the tail has fully appeared', () => {
    const { dashoffset } = trailDash(40, 120, 2000)
    // The visible dash starts 80 units before the road begins, so only 40 units show.
    expect(dashoffset).toBe(80)
  })

  it('lights nothing at the start of the drive', () => {
    expect(trailDash(0, 120, 2000).dashoffset).toBe(120)
  })
})

describe('headScale', () => {
  it('starts small at the far bend and grows towards the camera', () => {
    expect(headScale(0)).toBeCloseTo(0.7)
    expect(headScale(0.5)).toBeLessThan(headScale(1))
    expect(headScale(1)).toBeCloseTo(2.6)
  })
})

describe('followPan', () => {
  it('centres the car when the photograph is wide enough', () => {
    expect(followPan({ headFraction: 0.6, imageWidth: 1000, viewportWidth: 400 })).toBeCloseTo(-100)
  })

  it('never pans past the edge of the photograph', () => {
    expect(followPan({ headFraction: 0.95, imageWidth: 1000, viewportWidth: 400 })).toBe(-300)
    expect(followPan({ headFraction: 0.02, imageWidth: 1000, viewportWidth: 400 })).toBe(300)
  })

  it('does not pan when the photograph fits the screen', () => {
    expect(followPan({ headFraction: 0.9, imageWidth: 400, viewportWidth: 800 })).toBe(0)
  })
})
