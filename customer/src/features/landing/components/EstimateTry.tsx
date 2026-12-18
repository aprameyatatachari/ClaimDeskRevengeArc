import { useState } from 'react'

import { Receipt } from '@/features/receipt'
import { Checkbox } from '@/shared/ui/checkbox'
import { Label } from '@/shared/ui/label'
import { Tabs, TabsList, TabsTrigger } from '@/shared/ui/tabs'

import {
  EXAMPLE_CAR,
  EXAMPLE_CLAIMS,
  EXAMPLE_NCB_AT_STAKE_INR,
  priceExampleClaim,
} from '../example-claims'

/** The example calculator as a service receipt: pick a repair, toggle zero-dep, read the total. */
export function EstimateTry() {
  const [claimId, setClaimId] = useState(EXAMPLE_CLAIMS[1].id)
  const [zeroDep, setZeroDep] = useState(false)
  const claim = EXAMPLE_CLAIMS.find((example) => example.id === claimId) ?? EXAMPLE_CLAIMS[0]
  const payout = priceExampleClaim(claim, zeroDep)

  return (
    <div className="estimate-grid">
      <div className="estimate-copy">
        <h2 id="estimate-title" tabIndex={-1} className="landing-h2">
          Try an estimate.
        </h2>
        <p className="landing-lede">
          Pick a repair on our example car and see where every rupee goes: what the garage quotes,
          what parts lose to age, and what lands in your account.
        </p>
        <div className="estimate-controls">
          <p className="estimate-label" id="example-label">
            Example repair
          </p>
          <Tabs value={claimId} onValueChange={setClaimId}>
            <TabsList variant="ink" aria-labelledby="example-label">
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
          <div className="estimate-toggle">
            <Checkbox
              id="try-zero-dep"
              checked={zeroDep}
              onCheckedChange={(checked) => setZeroDep(checked === true)}
            />
            <Label htmlFor="try-zero-dep">With the zero-depreciation add-on</Label>
          </div>
        </div>
      </div>
      <Receipt
        className="estimate-receipt"
        payout={payout}
        source="sample"
        title="Service receipt"
        meta={`Example vehicle: ${EXAMPLE_CAR.description}, ${EXAMPLE_CAR.ncbPercent}% no-claim bonus`}
        compareKey={claim.id}
        ncbAtStakeInr={EXAMPLE_NCB_AT_STAKE_INR}
      />
    </div>
  )
}
