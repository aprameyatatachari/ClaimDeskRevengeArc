import { useQuery } from '@tanstack/react-query'

import { fetchGarages } from '@/features/filing/api'
import { Label } from '@/shared/ui/label'
import { RadioGroup, RadioGroupItem } from '@/shared/ui/radio-group'
import { Skeleton } from '@/shared/ui/skeleton'
import { Term } from '@/shared/components/Term'

import { nearestCity, type Place } from '../nearest-city'

type Props = {
  place: Place | null
  homeCity: string
  garageId: string | null
  onChoose: (garageId: string) => void
}

/** Cashless garages in the city closest to the accident, or the policy's city without a location. */
export function NearbyGarages({ place, homeCity, garageId, onChoose }: Props) {
  const garages = useQuery({ queryKey: ['garages'], queryFn: fetchGarages, staleTime: Infinity })
  const network = (garages.data ?? []).filter((garage) => garage.network)
  const closest = place ? nearestCity(place, [...new Set(network.map(({ city }) => city))]) : null
  const city = closest ?? homeCity
  const nearby = network.filter((garage) => garage.city === city)

  return (
    <section aria-labelledby="garages-title" className="roadside-step">
      <h2 id="garages-title" className="roadside-step-title">
        Where the car can go
      </h2>
      <p className="roadside-step-detail">
        <Term term="cashless">Cashless</Term> garages in {city},{' '}
        {closest ? 'the closest city to you that has them' : 'your policy’s city'}. Choose one if
        you know, or decide later.
      </p>
      {garages.isPending ? (
        <Skeleton className="mt-4 h-24" />
      ) : garages.isError ? (
        <p className="form-alert mt-4" role="alert">
          We couldn’t load the garages. You can choose one when you file.
        </p>
      ) : nearby.length === 0 ? (
        <p className="mt-4 text-sm">
          No cashless garage in {city} yet. Any garage can repair it, and we pay you back.
        </p>
      ) : (
        <RadioGroup
          value={garageId ?? ''}
          onValueChange={onChoose}
          aria-labelledby="garages-title"
          className="roadside-garages"
        >
          {nearby.map((garage) => (
            <Label key={garage.garage_id} htmlFor={garage.garage_id} className="roadside-garage">
              <RadioGroupItem id={garage.garage_id} value={garage.garage_id} />
              {garage.name}
            </Label>
          ))}
        </RadioGroup>
      )}
    </section>
  )
}
