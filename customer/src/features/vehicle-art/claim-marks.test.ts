import { describe, expect, it } from 'vitest'
import { placeMarks, waterlineY, type ClaimMark } from './claim-marks'
import { drawingFor } from './vehicle-drawings'

const mark = (claimId: string, type: ClaimMark['type']): ClaimMark => ({
  claimId,
  type,
  label: claimId,
  href: `/claims/${claimId}`,
})

const dzire = drawingFor('Maruti Dzire').drawing
const pulsar = drawingFor('Bajaj Pulsar NS200').drawing

describe('placeMarks', () => {
  it('marks accident damage at the front and theft above the roof', () => {
    const [accident, theft] = placeMarks(dzire, [mark('CL-1', 'accident'), mark('CL-2', 'theft')])
    expect(accident.x).toBeGreaterThan(theft.x)
    expect(theft.y).toBeLessThan(dzire.extent.top + 1)
  })

  it('keeps every mark inside the drawing', () => {
    const [x, y, width, height] = dzire.viewBox
    const placed = placeMarks(dzire, [
      mark('CL-1', 'accident'),
      mark('CL-2', 'glass'),
      mark('CL-3', 'flood'),
      mark('CL-4', 'theft'),
    ])
    for (const point of placed) {
      expect(point.x).toBeGreaterThanOrEqual(x)
      expect(point.x).toBeLessThanOrEqual(x + width)
      expect(point.y).toBeGreaterThanOrEqual(y)
      expect(point.y).toBeLessThanOrEqual(y + height)
    }
  })

  it('steps repeat claims of one kind apart', () => {
    const [first, second] = placeMarks(dzire, [mark('CL-1', 'glass'), mark('CL-2', 'glass')])
    expect(second.x).toBeLessThan(first.x)
  })

  it('marks a glass claim on a bike near its front, which has no windows', () => {
    const [glass] = placeMarks(pulsar, [mark('CL-1', 'glass')])
    const { left, right } = pulsar.extent
    expect(glass.x).toBeGreaterThan(left + (right - left) * 0.8)
  })

  it('places nothing when there are no open claims', () => {
    expect(placeMarks(dzire, [])).toEqual([])
  })
})

describe('waterlineY', () => {
  it('sits between the road and the roof', () => {
    const line = waterlineY(dzire)
    expect(line).toBeLessThan(dzire.groundY)
    expect(line).toBeGreaterThan(dzire.extent.top)
  })
})
