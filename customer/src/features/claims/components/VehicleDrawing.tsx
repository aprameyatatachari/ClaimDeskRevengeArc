import carDrawing from '@claimdesk/shared/art/motor-car.svg'
import bikeDrawing from '@claimdesk/shared/art/two-wheeler.svg'
import { vehicleDrawing } from '@claimdesk/shared/art/vehicles'

/**
 * A line drawing of the vehicle type, only for models we know. A custom policy may name
 * only a plate, so an unknown model gets no drawing rather than a misleading one.
 */
export function VehicleDrawing({ makeModel }: { makeModel: string }) {
  const kind = vehicleDrawing(makeModel)
  if (!kind) return null
  return (
    <img
      className="vehicle-drawing"
      src={kind === 'two-wheeler' ? bikeDrawing : carDrawing}
      alt={kind === 'two-wheeler' ? 'Two-wheeler, side view' : 'Car, side view'}
      width={320}
      height={140}
    />
  )
}
