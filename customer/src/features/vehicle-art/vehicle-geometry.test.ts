import { describe, expect, it } from 'vitest'
import { circlePath, drawCar, parsePoints, smoothPath } from './vehicle-geometry'

describe('parsePoints', () => {
  it('reads coordinates and corner marks', () => {
    expect(parsePoints('10,20! 30,40')).toEqual([
      { x: 10, y: 20, corner: true },
      { x: 30, y: 40, corner: false },
    ])
  })

  it('rejects a malformed point instead of drawing garbage', () => {
    expect(() => parsePoints('10,20 oops')).toThrow('Bad point "oops"')
  })
})

describe('smoothPath', () => {
  it('draws straight between corners', () => {
    const path = smoothPath(parsePoints('0,0! 30,0!'))
    expect(path).toBe('M0 0 C10 0 20 0 30 0')
  })

  it('closes a closed shape', () => {
    expect(smoothPath(parsePoints('0,0 10,0 10,10'), true)).toMatch(/ Z$/)
  })

  it('draws nothing for a single point', () => {
    expect(smoothPath(parsePoints('5,5'))).toBe('')
  })
})

describe('circlePath', () => {
  it('draws a full circle as two arcs', () => {
    expect(circlePath(10, 10, 5)).toBe('M5 10 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0')
  })
})

describe('drawCar', () => {
  const car = drawCar({
    size: [4000, 1500],
    axles: [700, 3200],
    tyre: 300,
    sill: 220,
    body: '50,300! 50,1000 2000,1500 3950,1000 3950,300!',
    glass: [],
    lines: [],
  })

  it('puts the wheels on the axles, resting on the road', () => {
    expect(car.wheels.map(({ cx, cy }) => [cx, cy])).toEqual([
      [700, 1200],
      [3200, 1200],
    ])
    expect(car.groundY).toBe(1500)
  })

  it('cuts an arch over each wheel', () => {
    expect(car.lines[0].match(/ A/g)).toHaveLength(2)
  })
})
