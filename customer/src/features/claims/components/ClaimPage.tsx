import { useEffect } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { ArrowLeft, CircleCheck } from 'lucide-react'

import { documentLabel, formatInr } from '@claimdesk/shared/format'
import { StatusMarker } from '@claimdesk/shared/desk/StatusMarker'

import { Receipt } from '@/features/receipt'
import { Skeleton } from '@/shared/ui/skeleton'
import { PageMessage } from '@/shared/components/PageMessage'

import type { ClaimDetail } from '../types'
import { useClaim, useClaimSummary } from '../use-claim'
import { AddMissingPanel } from './AddMissingPanel'
import { ClaimHeader } from './ClaimHeader'
import { ClaimTimeline } from './ClaimTimeline'
import { DownloadClaimLink } from './DownloadClaimLink'
import { MessagesList } from './MessagesList'
import { NcbDecisionPanel } from './NcbDecisionPanel'
import { NextStepPanel } from './NextStepPanel'
import { PayoutPendingNote } from './PayoutPendingNote'
import { RatingPanel } from './RatingPanel'
import { TakeBackPanel } from './TakeBackPanel'
import { WithdrawButton } from './WithdrawButton'

/** One claim: where it stands and whose move it is, what has happened so far, the money and the evidence. */
export function ClaimPage() {
  const { claimId = '' } = useParams()
  const location = useLocation()
  const justFiled = (location.state as { justFiled?: boolean } | null)?.justFiled === true
  const claim = useClaim(claimId)
  const summary = useClaimSummary(claimId)

  useEffect(() => {
    if (!claim.isSuccess) return
    const target = ['#missing-title', '#next-title'].includes(location.hash)
      ? location.hash.slice(1)
      : 'claim-heading'
    const heading = document.getElementById(target) ?? document.getElementById('claim-heading')
    heading?.focus()
  }, [claim.isSuccess, claimId, location.hash])

  if (claim.isPending)
    return (
      <div className="desk-page">
        {summary ? (
          <ClaimHeader key={summary.claim_id} claim={summary} />
        ) : (
          <Skeleton className="h-20" />
        )}
        <div className="mt-6 space-y-4">
          <Skeleton className="h-40" />
          <Skeleton className="h-64" />
        </div>
      </div>
    )
  if (claim.isError)
    return (
      <div className="desk-page">
        <PageMessage
          title="We couldn't open this claim"
          detail={claim.error.message}
          actionLabel="Try again"
          onAction={() => void claim.refetch()}
        />
      </div>
    )

  const data = claim.data
  const canAddMissing = data.can_upload && data.documents.missing.length > 0
  return (
    <div className="desk-page">
      <Link to="/" className="back-link">
        <ArrowLeft aria-hidden="true" />
        All claims
      </Link>
      {justFiled ? (
        <p role="status" className="filed-banner">
          <CircleCheck aria-hidden="true" />
          Claim {data.claim_id} is filed. We’ve sent you a copy of everything below.
        </p>
      ) : null}
      <ClaimHeader key={data.claim_id} claim={data} />

      <div className="claim-layout">
        <div className="claim-main">
          <NextStepPanel claim={data} />
          {data.take_back_until ? (
            <TakeBackPanel claim={{ ...data, take_back_until: data.take_back_until }} />
          ) : null}
          {data.needs_ncb_decision ? <NcbDecisionPanel claim={data} /> : null}
          {canAddMissing ? <AddMissingPanel claim={data} /> : null}
          {data.can_rate ? <RatingPanel claim={data} /> : null}
          <ClaimTimeline entries={data.timeline} />
          <ClaimMoney claim={data} />
        </div>

        <aside className="claim-aside" aria-label="Documents and photos">
          <section aria-labelledby="docs-title" className="aside-block">
            <h2 id="docs-title" className="aside-title">
              Documents
            </h2>
            <ul className="doc-list">
              {data.documents.required.map((doc) => {
                const missing = data.documents.missing.includes(doc)
                return (
                  <li key={doc}>
                    <span>{documentLabel(doc)}</span>
                    <StatusMarker
                      tone={missing ? 'attention' : 'approval'}
                      label={missing ? 'Needed' : 'Received'}
                    />
                  </li>
                )
              })}
            </ul>
          </section>
          <section aria-labelledby="photos-title" className="aside-block">
            <h2 id="photos-title" className="aside-title">
              Photos we have
            </h2>
            {data.photos.length === 0 ? (
              <p className="text-graphite mt-2 text-sm">No photos uploaded yet.</p>
            ) : (
              <ul className="photo-grid">
                {data.photos.map((photo) => (
                  <li key={photo.photo_id}>
                    <a href={photo.url} target="_blank" rel="noreferrer">
                      <img src={photo.url} alt={photo.filename} loading="lazy" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <DownloadClaimLink claimId={data.claim_id} />
          {data.can_withdraw ? <WithdrawButton claimId={data.claim_id} /> : null}
        </aside>
      </div>

      <div className="claim-history">
        <MessagesList messages={data.messages} />
      </div>
    </div>
  )
}

/** The receipt when the API has one; otherwise what is known about the money, never a false ₹0. */
function ClaimMoney({ claim }: { claim: ClaimDetail }) {
  if (claim.payout_pending && claim.payout)
    return <PayoutPendingNote cashless={claim.garage?.network === true} isFiled />
  if (claim.payout)
    return (
      <Receipt
        payout={claim.payout}
        source="estimate"
        title="Your payout"
        meta={`From the policy rules · vehicle age ${claim.payout.car_age_months} months`}
        compareKey={claim.claim_id}
        approvedAmountInr={claim.approved_amount_inr}
      />
    )
  return (
    <div className="receipt-pending">
      <p className="receipt-title">Payout</p>
      <p className="mt-2 text-sm">
        {claim.status === 'under_review'
          ? 'A claims handler is checking the details. You will see the amount once they decide.'
          : 'No payout for this claim.'}
      </p>
      {claim.approved_amount_inr != null ? (
        <p className="mt-3 flex items-baseline justify-between gap-3">
          <span className="font-semibold">Approved payout</span>
          <span className="tabular font-display text-2xl font-bold">
            {formatInr(claim.approved_amount_inr)}
          </span>
        </p>
      ) : null}
    </div>
  )
}
