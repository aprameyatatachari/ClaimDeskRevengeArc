import { describe, expect, it } from 'vitest'
import { drawingFor } from './vehicle-drawings'

// Every vehicle on the SureDrive book (backend/data/policies.json).
const POLICY_VEHICLES = [
  'Hyundai i20',
  'Maruti Swift',
  'Honda City',
  'Tata Nexon',
  'Kia Seltos',
  'Maruti Baleno',
  'Mahindra XUV700',
  'Hyundai Creta',
  'Renault Kwid',
  'Toyota Innova Crysta',
  'Maruti Dzire',
  'Honda Amaze',
  'Maruti Alto K10',
  'Tata Tiago',
  'Mahindra Scorpio-N',
  'MG ZS EV',
  'Audi Q3',
  'Toyota Fortuner',
  'Mercedes-Benz E-Class',
  'BMW X5',
  'Land Rover Defender',
  'Porsche 911 Carrera',
  'TVS Jupiter',
  'Honda Activa 6G',
  'Bajaj Pulsar NS200',
  'Ola S1 Pro',
  'Royal Enfield Classic 350',
  'Kawasaki Ninja ZX-10R',
  'Harley-Davidson Fat Boy',
]

describe('drawingFor', () => {
  it.each(POLICY_VEHICLES)('has a drawing of the %s itself', (makeModel) => {
    const { drawing, exact } = drawingFor(makeModel)
    expect(exact).toBe(true)
    expect(drawing.wheels).toHaveLength(2)
    expect(drawing.lines.every((line) => line.startsWith('M') && !line.includes('NaN'))).toBe(true)
  })

  it('draws every wheel standing on the road', () => {
    for (const makeModel of POLICY_VEHICLES) {
      const { drawing } = drawingFor(makeModel)
      for (const wheel of drawing.wheels) {
        expect(wheel.cy + wheel.r).toBeCloseTo(drawing.groundY)
      }
    }
  })

  it('keeps real proportions: an E-Class is longer than a Kwid', () => {
    const width = (makeModel: string) => drawingFor(makeModel).drawing.viewBox[2]
    expect(width('Mercedes-Benz E-Class')).toBeGreaterThan(width('Renault Kwid'))
  })

  it('matches models regardless of case and spacing', () => {
    expect(drawingFor('  maruti DZIRE ').exact).toBe(true)
  })

  it('falls back to a body-style silhouette for an unknown vehicle', () => {
    const { drawing, exact } = drawingFor('Tata Punch')
    expect(exact).toBe(false)
    expect(drawing.lines.length).toBeGreaterThan(0)
  })
})
