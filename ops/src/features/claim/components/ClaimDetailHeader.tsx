import { RegistrationPlate } from '@claimdesk/shared/desk/RegistrationPlate'
import { CLAIM_TYPE_LABELS, formatInr } from '@claimdesk/shared/format'

import { SlaBadge } from '@/shared/components/SlaBadge'
import { StatusTag } from '@/shared/components/StatusTag'

import type { QueueRow } from '@/features/queue/types'

/** What the header needs; a queue row has all of it, so it can show before the claim loads. */
export type ClaimHeaderFields = Pick<
  QueueRow,
  | 'claim_id'
  | 'status'
  | 'holder_first_name'
  | 'policy_no'
  | 'make_model'
  | 'reg_no'
  | 'city'
  | 'claim_type'
  | 'garage'
  | 'sla'
  | 'payout_pending'
  | 'estimated_payable_inr'
>

/** The claim's identity, holder, vehicle, SLA clock and estimate, across the top of its page. */
export function ClaimDetailHeader({ claim }: { claim: ClaimHeaderFields }) {
  return (
    <header className="review-head">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="review-id tabular">{claim.claim_id}</h1>
          <StatusTag status={claim.status} />
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <span className="font-semibold">
            {claim.holder_first_name} · {CLAIM_TYPE_LABELS[claim.claim_type]}
          </span>
          <span>{claim.make_model}</span>
          <RegistrationPlate number={claim.reg_no} />
        </p>
        <p className="text-graphite mt-1 text-xs">
          {[
            claim.garage
              ? `${claim.garage.name} (${claim.garage.network ? 'network' : 'non-network'})`
              : 'No garage yet',
            claim.city,
            claim.policy_no,
          ].join(' · ')}
        </p>
      </div>
      <div className="review-head-figures">
        <SlaBadge sla={claim.sla} />
        <div className="text-right">
          <div className="text-graphite text-xs">Estimate</div>
          <div className="review-amount tabular">
            {claim.payout_pending ? 'Awaiting quote' : formatInr(claim.estimated_payable_inr)}
          </div>
        </div>
      </div>
    </header>
  )
}
