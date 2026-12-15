import { useState } from 'react'

import { PayoutReceipt } from '@/features/claims/components/PayoutReceipt'
import { Checkbox } from '@/shared/ui/checkbox'
import { Label } from '@/shared/ui/label'
import { Tabs, TabsList, TabsTrigger } from '@/shared/ui/tabs'

import {
  EXAMPLE_CAR,
  EXAMPLE_CLAIMS,
  EXAMPLE_NCB_AT_STAKE_INR,
  priceExampleClaim,
} from '../example-claims'

/** The mechanism, live: pick an example claim and watch the receipt work out the payout. */
export function TryTheSums() {
  const [claimId, setClaimId] = useState(EXAMPLE_CLAIMS[1].id)
  const [zeroDep, setZeroDep] = useState(false)
  const claim = EXAMPLE_CLAIMS.find((example) => example.id === claimId) ?? EXAMPLE_CLAIMS[0]
  const payout = priceExampleClaim(claim, zeroDep)

  return (
    <section aria-labelledby="try-title" className="space-y-3">
      <h2 id="try-title" className="text-lg font-black tracking-tight">
        Try the sums on an example claim
      </h2>
      <Tabs value={claimId} onValueChange={setClaimId}>
        <TabsList variant="ink" aria-label="Example claim">
          {EXAMPLE_CLAIMS.map((example) => (
            <TabsTrigger
              key={example.id}
              value={example.id}
              className="leading-tight whitespace-normal"
            >
              {example.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div className="flex items-center gap-2">
        <Checkbox
          id="try-zero-dep"
          checked={zeroDep}
          onCheckedChange={(checked) => setZeroDep(checked === true)}
        />
        <Label htmlFor="try-zero-dep">With the zero-depreciation add-on</Label>
      </div>
      <PayoutReceipt payout={payout} ncbAtStakeInr={EXAMPLE_NCB_AT_STAKE_INR} />
      <p className="text-graphite text-xs">
        Example only: {EXAMPLE_CAR.description} with a {EXAMPLE_CAR.ncbPercent}% no-claim bonus.
        Your own estimate uses your policy and your garage's figures.
      </p>
    </section>
  )
}
