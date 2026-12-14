import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BadgeCheck } from 'lucide-react'

import { Label } from '@/shared/ui/label'
import { RadioGroup, RadioGroupItem } from '@/shared/ui/radio-group'
import { Skeleton } from '@/shared/ui/skeleton'
import { Term } from '@/shared/components/Term'
import { PageMessage } from '@/shared/components/PageMessage'
import { cn } from '@/shared/lib/utils'

import { fetchGarages } from '../api'
import type { ClaimDraft } from '../draft'

type Props = { draft: ClaimDraft; update: (changes: Partial<ClaimDraft>) => void; homeCity: string }

/** Pick a city, then a garage. Network garages first, because they're cashless. */
export function GarageStep({ draft, update, homeCity }: Props) {
  const garages = useQuery({ queryKey: ['garages'], queryFn: fetchGarages, staleTime: Infinity })
  const selected = garages.data?.find((garage) => garage.garage_id === draft.garageId)
  const [city, setCity] = useState(selected?.city ?? homeCity)

  const cities = useMemo(
    () => [...new Set((garages.data ?? []).map((garage) => garage.city))].sort(),
    [garages.data],
  )
  const inCity = useMemo(
    () =>
      (garages.data ?? [])
        .filter((garage) => garage.city === city)
        .sort((a, b) => Number(b.network) - Number(a.network) || a.name.localeCompare(b.name)),
    [garages.data, city],
  )

  if (garages.isPending) return <Skeleton className="h-64 w-full" />
  if (garages.isError)
    return (
      <PageMessage
        title="We couldn't load garages"
        detail={garages.error.message}
        actionLabel="Try again"
        onAction={() => void garages.refetch()}
      />
    )

  return (
    <div className="space-y-6">
      {draft.claimType === 'theft' ? (
        <p className="bg-sky p-3 text-sm font-semibold">
          For a stolen car you can skip this step. If parts were stolen and a garage is fixing the
          car, choose it.
        </p>
      ) : null}
      <p className="text-graphite text-sm">
        <Term term="cashless">Cashless</Term> garages bill us directly, so you pay only the
        deductible and anything not covered.
      </p>
      <div role="group" aria-label="City" className="flex flex-wrap gap-2">
        {cities.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={name === city}
            onClick={() => setCity(name)}
            className={cn(
              'border-ink h-10 border-2 px-3 text-sm font-bold transition-colors duration-150',
              name === city ? 'bg-ink text-paper' : 'hover:bg-paper-2',
            )}
          >
            {name}
          </button>
        ))}
      </div>
      <RadioGroup
        aria-label={`Garages in ${city}`}
        className="divide-ink border-ink divide-y-2 border-y-2"
        value={draft.garageId ?? ''}
        onValueChange={(garageId) => update({ garageId })}
      >
        {inCity.map((garage) => (
          <Label
            key={garage.garage_id}
            htmlFor={`garage-${garage.garage_id}`}
            className="has-[[data-state=checked]]:bg-sky flex cursor-pointer items-center gap-3 px-2 py-4"
          >
            <RadioGroupItem id={`garage-${garage.garage_id}`} value={garage.garage_id} />
            <span className="flex-1 text-base font-bold">{garage.name}</span>
            {garage.network ? (
              <span className="bg-mint text-mint-ink inline-flex items-center gap-1 px-2 py-0.5 text-xs font-extrabold uppercase">
                <BadgeCheck aria-hidden="true" className="size-3.5" />
                Cashless
              </span>
            ) : (
              <span className="text-graphite text-xs">Pay and get reimbursed</span>
            )}
          </Label>
        ))}
      </RadioGroup>
      {draft.claimType === 'theft' && draft.garageId ? (
        <button
          type="button"
          className="text-sm font-bold underline"
          onClick={() => update({ garageId: null })}
        >
          Clear garage
        </button>
      ) : null}
    </div>
  )
}
