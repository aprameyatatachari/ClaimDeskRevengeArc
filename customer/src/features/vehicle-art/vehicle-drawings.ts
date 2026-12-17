import { BIKE_PROFILES } from './bike-profiles'
import { bodyStyleFor, type BodyStyle } from './body-style'
import { CAR_PROFILES } from './car-profiles'
import { drawBike, drawCar, type VehicleDrawing } from './vehicle-geometry'

/** A generic silhouette in a 400 × 160 box, for vehicles without their own profile. */
type Sketch = { wheels: readonly { cx: number; cy: number; r: number }[]; lines: readonly string[] }

const SKETCH_VIEWBOX = [0, 0, 400, 160] as const
const SKETCH_GROUND_Y = 138
const SKETCH_RIM = 0.45
const SKETCH_EXTENT = { left: 52, right: 348, top: 30 }

const carWheels = (rear: number, front: number, r = 21, cy = 115) => [
  { cx: rear, cy, r },
  { cx: front, cy, r },
]

const BODY_STYLE_SKETCHES: Record<BodyStyle, Sketch> = {
  hatchback: {
    wheels: carWheels(96, 298),
    lines: [
      'M52 113 L52 90 Q54 78 66 74 L82 48 Q86 41 95 41 L208 40 Q222 40 232 48 L266 72 Q302 76 330 82 Q347 86 348 98 L348 113 L324 113 A26 26 0 0 0 272 113 L122 113 A26 26 0 0 0 70 113 Z',
      'M92 70 L102 50 L160 49 L160 71 Z',
      'M168 49 L212 49 Q221 49 229 56 L248 71 L168 71 Z',
      'M164 76 L164 108',
      'M176 82 L190 82',
      'M332 86 L346 92',
      'M54 80 L62 78',
    ],
  },
  sedan: {
    wheels: carWheels(102, 308),
    lines: [
      'M42 111 L42 92 Q44 82 58 80 L96 76 L128 47 Q135 40 145 40 L222 40 Q234 40 244 48 L276 72 Q316 76 344 84 Q358 88 358 100 L358 111 L334 111 A26 26 0 0 0 282 111 L128 111 A26 26 0 0 0 76 111 Z',
      'M108 72 L133 49 L182 48 L182 72 Z',
      'M190 48 L226 48 Q236 48 244 56 L262 72 L190 72 Z',
      'M186 76 L186 106',
      'M198 82 L212 82',
      'M342 88 L356 94',
      'M44 86 L54 84',
    ],
  },
  suv: {
    wheels: carWheels(100, 304, 23, 113),
    lines: [
      'M48 112 L48 70 Q48 56 60 54 L80 32 Q84 28 92 28 L240 28 Q250 28 256 34 L284 62 Q326 66 348 74 Q356 78 356 90 L356 112 L333 112 A29 29 0 0 0 275 112 L129 112 A29 29 0 0 0 71 112 Z',
      'M66 58 L84 36 L132 36 L132 60 Z',
      'M140 36 L190 36 L190 60 L140 60 Z',
      'M198 36 L238 36 Q246 36 252 42 L270 60 L198 60 Z',
      'M96 22 L236 22',
      'M194 64 L194 104',
      'M206 70 L220 70',
      'M340 78 L354 84',
      'M50 64 L58 62',
    ],
  },
  mpv: {
    wheels: carWheels(97, 307, 22, 114),
    lines: [
      'M44 112 L44 64 Q44 50 58 46 L74 30 Q78 26 86 26 L226 28 Q238 28 248 36 L296 66 Q330 70 348 78 Q356 82 356 94 L356 112 L334 112 A27 27 0 0 0 280 112 L124 112 A27 27 0 0 0 70 112 Z',
      'M60 50 L76 34 L108 34 L108 54 Z',
      'M116 34 L170 34 L170 58 L116 58 Z',
      'M178 34 L224 34 Q234 34 242 40 L276 62 L178 62 Z',
      'M174 64 L174 106',
      'M186 70 L200 70',
      'M338 82 L354 88',
    ],
  },
  coupe: {
    wheels: carWheels(99, 309, 21, 112),
    lines: [
      'M40 110 L40 98 Q42 88 56 84 Q92 52 140 44 Q180 38 214 46 Q240 52 262 70 Q312 76 344 88 Q358 94 358 104 L358 110 L334 110 A25 25 0 0 0 284 110 L124 110 A25 25 0 0 0 74 110 Z',
      'M110 72 Q140 52 180 49 L182 72 Z',
      'M190 49 Q222 51 248 70 L190 72 Z',
      'M186 76 L186 104',
      'M44 92 L74 92',
      'M336 88 Q344 84 350 92',
    ],
  },
  scooter: {
    wheels: [
      { cx: 110, cy: 116, r: 22 },
      { cx: 292, cy: 116, r: 22 },
    ],
    lines: [
      'M92 100 Q92 68 126 62 L210 62 Q222 64 216 84 L206 100 Z',
      'M118 58 Q160 46 208 56',
      'M150 100 L252 100',
      'M252 100 Q266 70 272 40 L278 22',
      'M262 22 L300 17',
      'M280 32 L294 34',
      'M84 100 Q110 82 136 100',
      'M268 100 Q292 84 316 100',
    ],
  },
  motorcycle: {
    wheels: [
      { cx: 100, cy: 108, r: 30 },
      { cx: 300, cy: 108, r: 30 },
    ],
    lines: [
      'M150 58 Q180 40 226 50 L236 66 L160 70 Z',
      'M106 62 L152 58',
      'M80 50 L114 60',
      'M160 72 L214 72 L220 100 L170 104 Z',
      'M100 108 L176 96',
      'M300 108 L262 34',
      'M248 30 L278 25',
      'M150 102 Q172 118 218 112',
      'M236 66 L262 40',
      'M128 62 L150 98',
      'M282 84 Q302 74 322 86',
    ],
  },
  sportbike: {
    wheels: [
      { cx: 102, cy: 108, r: 30 },
      { cx: 302, cy: 108, r: 30 },
    ],
    lines: [
      'M160 60 Q188 44 226 52 L232 64 L166 70 Z',
      'M110 58 L160 60',
      'M76 44 L118 56',
      'M232 62 Q252 34 286 42 L306 72 Q290 94 236 98 Q216 96 206 80',
      'M262 40 L280 30',
      'M166 74 L206 76 L214 100 L176 104 Z',
      'M102 108 L178 96',
      'M302 108 L282 62',
      'M140 98 Q150 92 166 96',
    ],
  },
  cruiser: {
    wheels: [
      { cx: 90, cy: 108, r: 30 },
      { cx: 312, cy: 108, r: 30 },
    ],
    lines: [
      'M150 56 Q190 36 232 52 Q214 66 160 66 Z',
      'M96 68 Q122 78 150 62',
      'M58 100 Q90 68 130 86',
      'M282 96 Q312 74 342 96',
      'M312 108 L268 42',
      'M248 28 Q262 42 288 30',
      'M172 72 L190 102 L210 72',
      'M118 114 L236 106',
      'M232 52 L268 44',
      'M210 72 L232 52',
    ],
  },
}

const keyFor = (makeModel: string) => makeModel.trim().toLowerCase()

/**
 * The drawing for a policy's vehicle: its own model profile when we have one,
 * otherwise a generic silhouette for its body style.
 *
 * @param makeModel - The vehicle's make and model, e.g. "Maruti Dzire".
 * @returns The drawing, and whether it is the model's own (`exact`).
 */
export function drawingFor(makeModel: string): { drawing: VehicleDrawing; exact: boolean } {
  const key = keyFor(makeModel)
  const car = CAR_PROFILES[key]
  if (car) return { drawing: drawCar(car), exact: true }
  const bike = BIKE_PROFILES[key]
  if (bike) return { drawing: drawBike(bike), exact: true }
  const sketch = BODY_STYLE_SKETCHES[bodyStyleFor(makeModel)]
  return {
    exact: false,
    drawing: {
      viewBox: SKETCH_VIEWBOX,
      groundY: SKETCH_GROUND_Y,
      extent: SKETCH_EXTENT,
      wheels: sketch.wheels.map((wheel) => ({ ...wheel, rim: SKETCH_RIM })),
      lines: sketch.lines,
      glass: [],
    },
  }
}
