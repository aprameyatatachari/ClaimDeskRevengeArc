import { BadgeCheck } from 'lucide-react'

// A few partner garages from the ClaimDesk demo data, to show how the picker reads.
const SAMPLE = [
  { name: 'Baner Auto Works', city: 'Pune', network: true },
  { name: 'Silk Board Motors', city: 'Bengaluru', network: true },
  { name: 'Hebbal Car Clinic', city: 'Bengaluru', network: false },
]

/** How garages look when you choose one: city first, cashless garages marked. */
export function GarageSample() {
  return (
    <ul aria-label="Example garages" className="border-ink divide-hairline divide-y border-2">
      {SAMPLE.map((garage) => (
        <li key={garage.name} className="flex items-center justify-between gap-4 px-4 py-3">
          <span>
            <span className="block font-bold">{garage.name}</span>
            <span className="text-graphite text-sm">{garage.city}</span>
          </span>
          {garage.network ? (
            <span className="border-ink inline-flex items-center gap-1 border-2 px-2 py-0.5 text-xs font-black">
              <BadgeCheck aria-hidden="true" className="size-4" />
              Cashless
            </span>
          ) : (
            <span className="text-graphite text-xs font-bold">Pay, then claim back</span>
          )}
        </li>
      ))}
    </ul>
  )
}
