import { nearestCity } from './nearest-city'

const CITIES = ['Bengaluru', 'Chennai', 'Delhi', 'Gurugram']

describe('nearestCity', () => {
  it.each([
    ['Hosur', { latitude: 12.74, longitude: 77.83 }, 'Bengaluru'],
    ['Vellore', { latitude: 12.92, longitude: 79.13 }, 'Chennai'],
    ['Manesar', { latitude: 28.35, longitude: 76.94 }, 'Gurugram'],
  ])('puts %s closest to the right city', (_town, place, city) => {
    expect(nearestCity(place, CITIES)).toBe(city)
  })

  it('never suggests a city it has no position for', () => {
    expect(nearestCity({ latitude: 0, longitude: 0 }, ['Atlantis'])).toBeNull()
    expect(nearestCity({ latitude: 0, longitude: 0 }, [])).toBeNull()
  })
})
