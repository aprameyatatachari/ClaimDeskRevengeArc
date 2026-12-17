import { useQuery } from '@tanstack/react-query'
import { Link, useLocation, useParams } from 'react-router'
import { ArrowLeft } from 'lucide-react'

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
import { DecisionCard } from './DecisionCard'
import { EvidencePanel } from './EvidencePanel'
import { GarageQuotePanel } from './GarageQuotePanel'
import { GarageQuoteWaiting } from './GarageQuoteWaiting'
import { HistoryList } from './HistoryList'
import { PayoutTable } from './PayoutTable'

/** One claim on one page: decision, copilot and evidence on the left, actions on the right. */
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
      <div className="px-6 py-5">
        {/* The queue already knows this claim's header: show it at once, so opening a
            ticket can morph straight into it while the rest loads. */}
        {queued ? <ClaimDetailHeader claim={queued} /> : <Skeleton className="mt-3 h-20" />}
        <Skeleton className="mt-5 h-64" />
      </div>
    )
  if (claim.isError)
    return (
      <div className="px-6 py-6">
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
    <div className="px-6 py-5">
      <Link
        to={returnTo}
        viewTransition
        className="inline-flex items-center gap-1 text-sm font-bold underline-offset-4 hover:underline"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Queue
      </Link>
      <ClaimDetailHeader claim={data} />

      <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_24rem]">
        <div className="space-y-5">
          <DecisionCard claim={data} />
          <CopilotPanel
            claimId={data.claim_id}
            status={data.status}
            isOutcomePending={copilot.isOutcomePending}
            onUse={copilot.use}
            onDismiss={copilot.dismiss}
            onClaimChanged={copilot.refreshClaim}
          />
          <PayoutTable claim={data} />
          <EvidencePanel claim={data} />
          <HistoryList events={data.history} />
        </div>
        <aside className="space-y-5 xl:sticky xl:top-20 xl:self-start">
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
          <section aria-labelledby="customer-view-title" className="border-ink border-2">
            <h2
              id="customer-view-title"
              className="border-ink bg-paper-2 border-b-2 px-4 py-2 text-sm font-black"
            >
              What the customer sees
            </h2>
            <div className="p-4 text-sm">
              <p>
                <span className="font-bold">{data.customer_view.status_label}</span> ·{' '}
                {data.customer_view.next_action.title}
              </p>
            </div>
          </section>
          {data.notifications.length > 0 ? (
            <details className="border-ink border-2">
              <summary className="bg-paper-2 cursor-pointer px-4 py-2 text-sm font-black">
                Outbox · {data.notifications.length} sent
              </summary>
              <OutboxList messages={[...data.notifications].reverse()} />
            </details>
          ) : null}
        </aside>
      </div>
    </div>
  )
}
