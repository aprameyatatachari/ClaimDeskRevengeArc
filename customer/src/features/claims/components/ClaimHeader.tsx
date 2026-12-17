import { TicketStub } from '@claimdesk/shared/desk/TicketStub'
import { CLAIM_TYPE_LABELS } from '@claimdesk/shared/format'

import type { ClaimSummary } from '../types'
import { useClaimMorph } from '../use-claim-morph'
import { StatusStamp } from './StatusStamp'

type Props = { claim: ClaimSummary }

/** The top of a claim page: reference, date, what happened and where it stands. */
export function ClaimHeader({ claim }: Props) {
  const morph = useClaimMorph(claim.claim_id)
  return (
    <header
      className="ticket mt-4 flex flex-wrap items-center gap-4 pr-4"
      style={{ viewTransitionName: morph.ticket }}
    >
      <TicketStub reference={claim.claim_id} date={claim.incident_date} />
      <div>
        <p className="text-graphite text-sm">{claim.garage?.name}</p>
        <h1
          id="claim-heading"
          tabIndex={-1}
          className="text-headline mt-1 w-fit font-black"
          style={{ viewTransitionName: morph.title }}
        >
          {CLAIM_TYPE_LABELS[claim.claim_type]}
        </h1>
      </div>
      <StatusStamp
        status={claim.status}
        label={claim.status_label}
        size="lg"
        style={{ viewTransitionName: morph.stamp }}
      />
    </header>
  )
}
