/** City centres for the cities our garages are in. A city missing here is never suggested. */
const CITY_CENTRES: Record<string, { latitude: number; longitude: number }> = {
  Ahmedabad: { latitude: 23.02, longitude: 72.57 },
  Bengaluru: { latitude: 12.97, longitude: 77.59 },
  Chandigarh: { latitude: 30.73, longitude: 76.78 },
  Chennai: { latitude: 13.08, longitude: 80.27 },
  Delhi: { latitude: 28.61, longitude: 77.21 },
  Gurugram: { latitude: 28.46, longitude: 77.03 },
  Hyderabad: { latitude: 17.39, longitude: 78.49 },
  Jaipur: { latitude: 26.91, longitude: 75.79 },
  Kochi: { latitude: 9.93, longitude: 76.27 },
  Kolkata: { latitude: 22.57, longitude: 88.36 },
  Lucknow: { latitude: 26.85, longitude: 80.95 },
  Mumbai: { latitude: 19.08, longitude: 72.88 },
  Pune: { latitude: 18.52, longitude: 73.86 },
}

const DEGREES_TO_RADIANS = Math.PI / 180

export type Place = { latitude: number; longitude: number }

/**
 * Squared distance in degrees, with longitude shrunk for the latitude. Enough to rank cities
 * hundreds of kilometres apart; not a distance to show anyone.
 */
function separation(a: Place, b: Place): number {
  const east = (a.longitude - b.longitude) * Math.cos(a.latitude * DEGREES_TO_RADIANS)
  return (a.latitude - b.latitude) ** 2 + east ** 2
}

/** The closest of these cities to a place, or null when none of them is on our map. */
export function nearestCity(place: Place, cities: string[]): string | null {
  const known = cities.filter((city) => city in CITY_CENTRES)
  if (known.length === 0) return null
  return known.reduce((best, city) =>
    separation(place, CITY_CENTRES[city]) < separation(place, CITY_CENTRES[best]) ? city : best,
  )
}
