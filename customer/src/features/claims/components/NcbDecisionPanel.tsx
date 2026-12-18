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
    <section aria-labelledby="ncb-title" className="task-panel">
      <h2 id="ncb-title" className="task-title">
        Claim, or keep your <Term term="NCB">no-claim bonus</Term>?
      </h2>
      <dl className="ncb-compare">
        <div>
          <dt>Estimated payout now</dt>
          <dd className="tabular">{formatInr(payout)}</dd>
        </div>
        <div>
          <dt>Bonus you’d lose at renewal</dt>
          <dd className="tabular">{formatInr(stake)}</dd>
        </div>
      </dl>
      <p className="mt-4 text-sm leading-relaxed">
        A paid claim resets your renewal discount to 0%. Paying for this repair yourself would leave
        you about <strong className="tabular">{formatInr(stake - payout)}</strong> better off at
        renewal. It’s your choice either way.
      </p>
      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <Button
          size="lg"
          className="flex-1"
          disabled={decideNcb.isPending}
          onClick={() => decideNcb.mutate('withdraw')}
        >
          {decideNcb.isPending && decideNcb.variables === 'withdraw' ? (
            <LoaderCircle aria-hidden="true" className="animate-spin" />
          ) : null}
          Keep my bonus, withdraw claim
        </Button>
        <Button
          size="lg"
          variant="outline"
          className="flex-1"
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
        <p role="alert" className="field-error mt-3">
          {decideNcb.error.message}
        </p>
      ) : null}
    </section>
  )
}
