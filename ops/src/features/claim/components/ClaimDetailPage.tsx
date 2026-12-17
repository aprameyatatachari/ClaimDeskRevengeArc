import { useQuery } from '@tanstack/react-query'
import { RegistrationPlate } from '@claimdesk/shared/desk/RegistrationPlate'
import { Link, useLocation, useParams } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { CLAIM_TYPE_LABELS, formatInr } from '@claimdesk/shared/format'

import { useHasRole } from '@/features/staff-session'
import { PageMessage } from '@/shared/components/PageMessage'
import { OutboxList } from '@/shared/components/OutboxList'
import { SlaBadge } from '@/shared/components/SlaBadge'
import { StatusTag } from '@/shared/components/StatusTag'
import { Skeleton } from '@/shared/ui/skeleton'
import { CopilotPanel } from '@/features/copilot'

import { fetchOpsClaim, opsClaimKey } from '../api'
import { useCopilotDraft } from '../use-copilot-draft'
import { ActionPanel } from './ActionPanel'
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

  if (claim.isPending)
    return (
      <div className="space-y-3 px-6 py-6">
        <Skeleton className="h-10 w-80" />
        <Skeleton className="h-64" />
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
        className="inline-flex items-center gap-1 text-sm font-bold underline-offset-4 hover:underline"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Queue
      </Link>
      <header className="border-ink mt-3 flex flex-wrap items-end justify-between gap-4 border-b-2 pb-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-black tracking-tight">{data.claim_id}</h1>
            <StatusTag status={data.status} className="text-xs" />
          </div>
          <p className="mt-1 text-sm">
            <span className="font-bold">{data.holder_first_name}</span> · {data.policy_no} ·{' '}
            {data.make_model} · <RegistrationPlate number={data.reg_no} /> · {data.city} ·{' '}
            {CLAIM_TYPE_LABELS[data.claim_type]}
            {data.garage
              ? ` · ${data.garage.name} (${data.garage.network ? 'network' : 'non-network'})`
              : ''}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <SlaBadge sla={data.sla} />
          <div className="text-right">
            <div className="text-graphite text-xs">Estimate</div>
            <div className="tabular text-2xl font-black">
              {data.payout_pending ? 'Awaiting quote' : formatInr(data.estimated_payable_inr)}
            </div>
          </div>
        </div>
      </header>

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
              <p className="font-bold">{data.customer_view.status_label}</p>
              <p className="mt-1">{data.customer_view.next_action.title}</p>
              <p className="text-graphite">{data.customer_view.next_action.detail}</p>
            </div>
          </section>
          <section aria-labelledby="outbox-title" className="border-ink border-2">
            <h2
              id="outbox-title"
              className="border-ink bg-paper-2 border-b-2 px-4 py-2 text-sm font-black"
            >
              Outbox
            </h2>
            <OutboxList messages={[...data.notifications].reverse()} />
          </section>
        </aside>
      </div>
    </div>
  )
}
