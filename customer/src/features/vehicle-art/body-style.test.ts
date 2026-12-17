import { describe, expect, it } from 'vitest'
import { bodyStyleFor } from './body-style'

describe('bodyStyleFor', () => {
  it.each([
    ['Maruti Dzire', 'sedan'],
    ['Mercedes-Benz E-Class', 'sedan'],
    ['Hyundai i20', 'hatchback'],
    ['Tata Nexon', 'suv'],
    ['Land Rover Defender', 'suv'],
    ['Toyota Innova Crysta', 'mpv'],
    ['Porsche 911 Carrera', 'coupe'],
    ['Honda Activa 6G', 'scooter'],
    ['Ola S1 Pro', 'scooter'],
    ['Bajaj Pulsar NS200', 'motorcycle'],
    ['Kawasaki Ninja ZX-10R', 'sportbike'],
    ['Harley-Davidson Fat Boy', 'cruiser'],
    ['Royal Enfield Classic 350', 'cruiser'],
  ])('draws a %s as a %s', (makeModel, style) => {
    expect(bodyStyleFor(makeModel)).toBe(style)
  })

  it('ignores letter case', () => {
    expect(bodyStyleFor('HONDA CITY')).toBe('sedan')
  })

  it('falls back to a hatchback for a car it does not know', () => {
    expect(bodyStyleFor('Unknown Roadster')).toBe('hatchback')
    expect(bodyStyleFor('')).toBe('hatchback')
  })
})
