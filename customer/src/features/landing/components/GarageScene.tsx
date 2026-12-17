import { useRef, useState } from 'react'
import { CarFront, Bike } from 'lucide-react'
import carDrawing from '@claimdesk/shared/art/motor-car.svg'
import bikeDrawing from '@claimdesk/shared/art/two-wheeler.svg'
import { gsap, MOTION_OK, useGSAP } from '@/shared/lib/motion'

/** The illustrated vehicle selector in the policy registration bay. */
export function GarageScene() {
  const [bike, setBike] = useState(false)
  const sheet = useRef<HTMLElement>(null)
  useGSAP(
    () => {
      const media = gsap.matchMedia()
      media.add(MOTION_OK, () => {
        gsap.fromTo(
          '.vehicle-drawing',
          { clipPath: 'inset(0 88% 0 0)', opacity: 0.6 },
          { clipPath: 'inset(0 0% 0 0)', opacity: 1, duration: 0.55, ease: 'power2.out' },
        )
      })
      return () => media.revert()
    },
    { scope: sheet, dependencies: [bike], revertOnUpdate: true },
  )
  return (
    <figure className="garage-scene" ref={sheet}>
      <div className="drawing-label">
        <span>Vehicle profile</span>
        <span>Side elevation</span>
      </div>
      <div className="drawing-field">
        <svg className="bay-light" viewBox="0 0 640 120" fill="none" aria-hidden="true">
          <g stroke="currentColor">
            <path d="M283 0v22m72-22v22m-94 1h116l13 8H249l12-8Z" />
            <path opacity=".25" d="m253 32-76 83m207-83 76 83" />
          </g>
        </svg>
        <img
          className="vehicle-drawing"
          src={bike ? bikeDrawing : carDrawing}
          alt={bike ? 'Two-wheeler in side elevation' : 'Motor car in side elevation'}
        />
      </div>
      <figcaption>
        <div role="group" aria-label="Vehicle illustration" className="drawing-switch">
          <button type="button" aria-pressed={!bike} onClick={() => setBike(false)}>
            <CarFront />
            Car
          </button>
          <button type="button" aria-pressed={bike} onClick={() => setBike(true)}>
            <Bike />
            Two-wheeler
          </button>
        </div>
        <span aria-hidden="true" className="drawing-scale" />
      </figcaption>
    </figure>
  )
}
