/** Silhouettes the neon vehicle drawing knows how to draw. */
export type BodyStyle =
  | 'hatchback'
  | 'sedan'
  | 'suv'
  | 'mpv'
  | 'coupe'
  | 'scooter'
  | 'motorcycle'
  | 'sportbike'
  | 'cruiser'

// Model names as they appear on SureDrive policies (`vehicle.make_model`).
// Matching is on a distinctive word so "Maruti Swift" and "Swift" both work.
const MODEL_STYLES: ReadonlyArray<readonly [BodyStyle, readonly string[]]> = [
  ['scooter', ['jupiter', 'activa', 'ola s1', 'scooter']],
  ['sportbike', ['ninja', 'zx-', 'r15', 'rc 390']],
  ['cruiser', ['fat boy', 'harley', 'classic 350', 'meteor', 'royal enfield']],
  ['motorcycle', ['pulsar', 'apache', 'splendor', 'duke', 'bike']],
  ['coupe', ['911', 'carrera', 'coupe']],
  ['mpv', ['innova', 'ertiga', 'carens', 'marazzo']],
  [
    'suv',
    [
      'nexon',
      'seltos',
      'xuv',
      'creta',
      'scorpio',
      'zs ev',
      'q3',
      'fortuner',
      'x5',
      'defender',
      'brezza',
      'venue',
      'thar',
    ],
  ],
  ['sedan', ['city', 'dzire', 'amaze', 'e-class', 'verna', 'ciaz', 'slavia', 'virtus', 'sedan']],
]

/**
 * The silhouette to draw for a policy's vehicle. Unknown cars fall back to a
 * hatchback, the most common body style on the book.
 *
 * @param makeModel - The vehicle's make and model, e.g. "Maruti Dzire".
 */
export function bodyStyleFor(makeModel: string): BodyStyle {
  const name = makeModel.toLowerCase()
  const match = MODEL_STYLES.find(([, words]) => words.some((word) => name.includes(word)))
  return match ? match[0] : 'hatchback'
}
