import { CLAIM_TYPE_LABELS, formatInr } from '@claimdesk/shared/format'

import { cn } from '@/shared/lib/utils'

import type { PostedClaim } from './posting-scene'

/** The filed claim as a sheet of paper, ready to be sent. */
export function ClaimSheet({ claim, className }: { claim: PostedClaim; className?: string }) {
  return (
    <div className={cn('receipt-sheet p-3', className)}>
      <p className="text-graphite text-xs font-bold tracking-[0.06em] uppercase">
        To the claims team
      </p>
      <p className="mt-1 text-xl font-black tracking-tight">{claim.claim_id}</p>
      <p className="mt-2 font-bold">{CLAIM_TYPE_LABELS[claim.claim_type]}</p>
      {claim.estimated_payable_inr != null && !claim.payout_pending ? (
        <p className="text-graphite text-sm">Estimate {formatInr(claim.estimated_payable_inr)}</p>
      ) : null}
    </div>
  )
}
