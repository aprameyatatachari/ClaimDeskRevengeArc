import { useQuery } from '@tanstack/react-query'
import { Link, useLocation, useParams } from 'react-router'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import { StatusMarker } from '@claimdesk/shared/desk/StatusMarker'
import { customerStatusTone } from '@claimdesk/shared/status-tone'

import { useHasRole } from '@/features/staff-session'
import { PageMessage } from '@/shared/components/PageMessage'
import { OutboxList } from '@/shared/components/OutboxList'
import { Skeleton } from '@/shared/ui/skeleton'
import { CopilotPanel } from '@/features/copilot'

import { fetchOpsClaim, opsClaimKey } from '../api'
import { useCopilotDraft } from '../use-copilot-draft'
import { useQueuedClaim } from '../use-queued-claim'
import { ActionPanel } from './ActionPanel'
import { ClaimDetailHeader } from './ClaimDetailHeader'
import { CustomerRating } from './CustomerRating'
import { DecisionCard } from './DecisionCard'
import { EvidencePanel } from './EvidencePanel'
import { GarageQuotePanel } from './GarageQuotePanel'
import { GarageQuoteWaiting } from './GarageQuoteWaiting'
import { HistoryList } from './HistoryList'
import { PayoutTable } from './PayoutTable'

/**
 * One claim on one page, in the order a reviewer works it: the engine's recommendation and
 * reason, the money and the evidence, then the action. The copilot is optional and sits apart.
 */
export function ClaimDetailPage() {
  const { state } = useLocation()
  const returnTo =
    typeof state?.returnTo === 'string' && state.returnTo.startsWith('/?') ? state.returnTo : '/'
  const { claimId = '' } = useParams()
  const claim = useQuery({ queryKey: opsClaimKey(claimId), queryFn: () => fetchOpsClaim(claimId) })
  const canDecide = useHasRole('senior_ops')
  const copilot = useCopilotDraft(claimId, canDecide)
  const queued = useQueuedClaim(claimId)

  if (claim.isPending)
    return (
      <div className="staff-page">
        {/* The queue already knows this claim's header: show it at once while the rest loads. */}
        {queued ? <ClaimDetailHeader claim={queued} /> : <Skeleton className="mt-3 h-20" />}
        <Skeleton className="mt-5 h-64" />
      </div>
    )
  if (claim.isError)
    return (
      <div className="staff-page">
        <PageMessage
          title={`Couldn't open ${claimId}`}
          detail={claim.error.message}
          actionLabel="Try again"
          onAction={() => void claim.refetch()}
        />
      </div>
    )

  const data = claim.data
  return (
    <div className="staff-page">
      <Link to={returnTo} className="back-link">
        <ArrowLeft aria-hidden="true" />
        Queue
      </Link>
      <ClaimDetailHeader claim={data} />

      <div className="review-layout">
        <div className="review-main">
          <section aria-labelledby="group-recommendation" className="review-group">
            <h2 id="group-recommendation" className="review-group-label">
              Recommendation and reason
            </h2>
            <DecisionCard claim={data} />
          </section>
          <section aria-labelledby="group-evidence" className="review-group">
            <h2 id="group-evidence" className="review-group-label">
              Money and evidence
            </h2>
            <PayoutTable claim={data} />
            <EvidencePanel claim={data} />
          </section>
          <HistoryList events={data.history} />
        </div>
        <aside aria-labelledby="group-action" className="review-aside">
          <h2 id="group-action" className="review-group-label">
            Action
          </h2>
          {data.status === 'AWAITING_GARAGE_QUOTE' ? (
            data.can_decide ? (
              <GarageQuotePanel claim={data} />
            ) : (
              <GarageQuoteWaiting />
            )
          ) : null}
          <ActionPanel
            key={`${data.status_updated_at}-${copilot.draft?.conversationId ?? 'blank'}`}
            claim={data}
            initialForm={copilot.draft?.form}
            onSaved={copilot.onSaved}
          />
          <section aria-labelledby="customer-view-title" className="staff-panel staff-public">
            <h2 id="customer-view-title" className="staff-panel-title">
              What the customer sees
            </h2>
            <div className="p-4 text-sm">
              <StatusMarker
                tone={customerStatusTone(data.customer_view.status)}
                label={data.customer_view.status_label}
              />
              <p className="mt-2">{data.customer_view.next_action.title}</p>
              {data.rating ? <CustomerRating rating={data.rating} /> : null}
            </div>
          </section>
          {data.notifications.length > 0 ? (
            <details className="staff-panel disclosure">
              <summary className="staff-panel-title cursor-pointer">
                <ChevronRight aria-hidden="true" className="disclosure-chevron" />
                Outbox · {data.notifications.length} sent
              </summary>
              <OutboxList messages={[...data.notifications].reverse()} />
            </details>
          ) : null}
          <section aria-labelledby="group-copilot" className="review-copilot">
            <h2 id="group-copilot" className="review-group-label">
              Copilot <span className="font-normal">· optional</span>
            </h2>
            <CopilotPanel
              claimId={data.claim_id}
              status={data.status}
              isOutcomePending={copilot.isOutcomePending}
              onUse={copilot.use}
              onDismiss={copilot.dismiss}
              onClaimChanged={copilot.refreshClaim}
            />
          </section>
        </aside>
      </div>
    </div>
  )
}
