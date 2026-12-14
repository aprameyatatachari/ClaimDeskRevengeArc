import { formatInr } from '@claimdesk/shared/format'
import { LoaderCircle } from 'lucide-react'

import { Button } from '@/shared/ui/button'
import { Term } from '@/shared/components/Term'

import type { ClaimDetail } from '../types'
import { useClaimActions } from '../use-claim'

/** The NCB advisor: claiming would cost more at renewal than it pays now. The customer decides. */
export function NcbDecisionPanel({ claim }: { claim: ClaimDetail }) {
  const { decideNcb } = useClaimActions(claim.claim_id)
  const payout = claim.payout?.payout_inr ?? claim.estimated_payable_inr ?? 0
  const stake = claim.ncb_at_stake_inr
  return (
    <section aria-labelledby="ncb-title" className="border-ink border-2">
      <h2 id="ncb-title" className="border-ink border-b-2 px-5 py-3 text-lg font-black">
        Claim, or keep your <Term term="NCB">no-claim bonus</Term>?
      </h2>
      <div className="grid grid-cols-2">
        <div className="border-ink border-r-2 p-5">
          <p className="text-graphite text-sm">This claim pays about</p>
          <p className="tabular text-3xl font-black">{formatInr(payout)}</p>
        </div>
        <div className="bg-marker p-5">
          <p className="text-sm">Your bonus is worth about</p>
          <p className="tabular text-3xl font-black">{formatInr(stake)}</p>
        </div>
      </div>
      <p className="px-5 pt-4 text-sm">
        A paid claim resets your renewal discount to 0%. Paying for this repair yourself would leave
        you about <strong className="tabular">{formatInr(stake - payout)}</strong> better off at
        renewal. It's your choice either way.
      </p>
      <div className="flex flex-col gap-2 p-5 sm:flex-row">
        <Button
          className="h-12 flex-1 text-base font-bold"
          disabled={decideNcb.isPending}
          onClick={() => decideNcb.mutate('withdraw')}
        >
          {decideNcb.isPending && decideNcb.variables === 'withdraw' ? (
            <LoaderCircle aria-hidden="true" className="animate-spin" />
          ) : null}
          Keep my bonus, withdraw claim
        </Button>
        <Button
          variant="outline"
          className="border-ink h-12 flex-1 border-2 text-base font-bold"
          disabled={decideNcb.isPending}
          onClick={() => decideNcb.mutate('proceed')}
        >
          {decideNcb.isPending && decideNcb.variables === 'proceed' ? (
            <LoaderCircle aria-hidden="true" className="animate-spin" />
          ) : null}
          Go ahead with the claim
        </Button>
      </div>
      {decideNcb.isError ? (
        <p role="alert" className="text-alarm px-5 pb-4 text-sm font-semibold">
          {decideNcb.error.message}
        </p>
      ) : null}
    </section>
  )
}
