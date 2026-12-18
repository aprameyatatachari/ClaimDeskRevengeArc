import { CLAIM_TYPE_LABELS, formatDate } from '@claimdesk/shared/format'

import { useStatusFlash } from '@/shared/lib/motion'

import type { ClaimSummary } from '../types'
import { ClaimStatus } from './ClaimStatus'

/** The top of a claim page: what happened, its reference, and where it stands. */
export function ClaimHeader({ claim }: { claim: ClaimSummary }) {
  const status = useStatusFlash<HTMLDivElement>(claim.status)
  return (
    <header className="claim-head">
      <div className="min-w-0">
        <p className="claim-head-ref">
          <span className="tabular">{claim.claim_id}</span>
          <span aria-hidden="true">·</span>
          <span>Incident {formatDate(claim.incident_date)}</span>
          {claim.garage ? (
            <>
              <span aria-hidden="true">·</span>
              <span>{claim.garage.name}</span>
            </>
          ) : null}
        </p>
        <h1 id="claim-heading" tabIndex={-1} className="claim-head-title">
          {CLAIM_TYPE_LABELS[claim.claim_type]}
        </h1>
      </div>
      <div ref={status} className="status-flash">
        <span data-flash aria-hidden="true" />
        <ClaimStatus status={claim.status} label={claim.status_label} size="lg" />
      </div>
    </header>
  )
}
