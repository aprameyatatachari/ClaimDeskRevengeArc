import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { formatDateTime, formatInr } from '@claimdesk/shared/format'
import { StatusMarker } from '@claimdesk/shared/desk/StatusMarker'

import { PageMessage } from '@/shared/components/PageMessage'
import { cn } from '@/shared/lib/utils'
import { Skeleton } from '@/shared/ui/skeleton'

import { fetchAnalytics } from '../api'
import type { Analytics } from '../types'
import { workWaiting } from '../work-waiting'
import { BarList } from './BarList'
import { IntakeChart } from './IntakeChart'
import { RatingsSummary } from './RatingsSummary'

const percent = (rate: number) => `${Math.round(rate * 100)}%`
const days = (value: number | null) => (value === null ? '—' : `${value.toFixed(1)} days`)
const AGING_LABELS = {
  under_24h: 'Under 24 h',
  '24_to_48h': '24–48 h',
  '48h_to_7d': '48 h – 7 days',
  over_7d: 'Over 7 days',
}

function Section({
  title,
  note,
  children,
  className,
}: {
  title: string
  note?: string
  children: ReactNode
  className?: string
}) {
  return (
    <section aria-label={title} className={cn('analytics-section', className)}>
      <h2 className="analytics-title">{title}</h2>
      {note ? <p className="text-graphite text-xs">{note}</p> : null}
      <div className="mt-3">{children}</div>
    </section>
  )
}

function Figures({ items }: { items: [string, string, boolean?][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
      {items.map(([label, value, alert]) => (
        <div key={label}>
          <dt className="text-graphite text-xs">{label}</dt>
          <dd className={cn('tabular text-2xl font-semibold', alert && 'text-alarm')}>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

const entries = (record: Record<string, number>) =>
  Object.entries(record)
    .sort((a, b) => b[1] - a[1])
    .map(([label, value]) => ({ label, value }))

function Report({ data }: { data: Analytics }) {
  const { load, automation, sla, money, cycle_time: cycle } = data
  return (
    <div className="grid gap-x-10 gap-y-8 lg:grid-cols-2">
      <Section
        title="Where is work waiting?"
        note="Open claims by who has to move next"
        className="analytics-lead lg:col-span-2"
      >
        <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <BarList label="Open claims by who moves next" items={workWaiting(load.by_status)} />
          <Figures
            items={[
              ['Open claims', String(load.open_claims)],
              ['Waiting on a reviewer', String(sla.in_review)],
              ['Over the 48 h SLA', String(sla.breached_now), sla.breached_now > 0],
              ['Filed today · last 7 days', `${load.filed_today} · ${load.filed_last_7_days}`],
            ]}
          />
        </div>
        {sla.breached_claim_ids.length > 0 ? (
          <p className="analytics-breached">
            <StatusMarker tone="error" label="Breached" />{' '}
            {sla.breached_claim_ids.map((claimId, index) => (
              <span key={claimId}>
                {index > 0 ? ', ' : ''}
                <Link to={`/claims/${claimId}`} className="text-link tabular">
                  {claimId}
                </Link>
              </span>
            ))}
          </p>
        ) : null}
      </Section>

      <Section title="Claims filed" note="Per day, last 30 days">
        <IntakeChart intake={data.intake} />
      </Section>
      <Section
        title="Open claims by time in status"
        note="SLA: reviews within 48 hours; docs reminders every 72 hours"
      >
        <BarList
          label="Open claims by time in status"
          items={Object.entries(AGING_LABELS).map(([key, label]) => ({
            label,
            value: sla.aging[key as keyof typeof AGING_LABELS],
            tone: key === '48h_to_7d' || key === 'over_7d' ? 'alert' : 'default',
          }))}
        />
        <p className="text-graphite mt-2 text-xs">
          {sla.breach_alerts_sent} breach alerts sent to the ops lead.
        </p>
      </Section>

      <Section title="Automation" note={`Across ${automation.triaged_claims} triaged claims`}>
        <Figures
          items={[
            ['Straight-through', percent(automation.straight_through_rate)],
            ['Fast-tracked', percent(automation.fast_track_rate)],
            ['Fast-track count', String(automation.fast_track_count)],
            ['Avg fast-track payout', formatInr(automation.average_fast_track_payout_inr)],
          ]}
        />
      </Section>
      <Section
        title="Speed"
        note={`Filing to first decision, ${cycle.decided_claims} decided claims`}
      >
        <Figures
          items={[
            ['Average', days(cycle.average_days)],
            ['Median', days(cycle.median_days)],
          ]}
        />
      </Section>

      <Section title="Money">
        <Figures
          items={[
            ['Open exposure (estimates)', formatInr(money.open_estimated_exposure_inr)],
            ['Approved', formatInr(money.approved_total_inr)],
            ['Settled', formatInr(money.settled_total_inr)],
            ['Engine estimate for approved', formatInr(money.estimated_for_approved_inr)],
          ]}
        />
      </Section>
      <Section title="Claims by status">
        <BarList label="Claims by status" items={entries(load.by_status)} />
      </Section>

      <Section title="Rules matched" note="Which triage rule routed each claim">
        <BarList label="Rules matched" items={entries(data.rules)} />
      </Section>
      <Section title="Flags raised">
        <BarList label="Flags raised" items={entries(data.flags)} />
      </Section>

      <Section
        title="Garages"
        note={`${percent(data.garages.network_share)} of claims with a garage use the cashless network`}
      >
        <BarList
          label="Claims by garage"
          items={data.garages.by_garage.map((garage) => ({
            label: `${garage.name}, ${garage.city}${garage.network ? '' : ' (non-network)'}`,
            value: garage.claims,
          }))}
        />
      </Section>
      <Section
        title="Customer ratings"
        note={`${data.satisfaction.rated_claims} of ${data.satisfaction.rateable_claims} settled or rejected claims rated`}
      >
        <RatingsSummary satisfaction={data.satisfaction} />
      </Section>
      <Section title="Customer side">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
          <dt className="col-span-2 mt-1 font-semibold">NCB advisor</dt>
          <dt>Advised</dt>
          <dd className="tabular text-right font-semibold">{data.ncb_advisory.advised}</dd>
          <dt>Kept their bonus (withdrew)</dt>
          <dd className="tabular text-right font-semibold">{data.ncb_advisory.withdrawn}</dd>
          <dt>Claimed anyway</dt>
          <dd className="tabular text-right font-semibold">{data.ncb_advisory.proceeded}</dd>
          <dt>Still deciding</dt>
          <dd className="tabular text-right font-semibold">{data.ncb_advisory.waiting}</dd>
          <dt className="col-span-2 mt-3 font-semibold">Document chase</dt>
          <dt>Waiting on documents</dt>
          <dd className="tabular text-right font-semibold">{data.document_chase.docs_pending}</dd>
          <dt>Reminders sent</dt>
          <dd className="tabular text-right font-semibold">{data.document_chase.reminders_sent}</dd>
          <dt>Auto-closed after 15 days</dt>
          <dd className="tabular text-right font-semibold">{data.document_chase.auto_closed}</dd>
        </dl>
      </Section>
    </div>
  )
}

/** The ops lead's numbers, opening with where work is waiting, then SLA, automation and money. */
export function AnalyticsPage() {
  const analytics = useQuery({
    queryKey: ['analytics'],
    queryFn: fetchAnalytics,
    refetchInterval: 60_000,
  })
  return (
    <div className="staff-page">
      <div className="staff-page-head">
        <h1 className="staff-title">Analytics</h1>
        {analytics.data ? (
          <p className="text-graphite text-xs">
            As of {formatDateTime(analytics.data.generated_at)} IST
          </p>
        ) : null}
      </div>
      <div className="mt-5">
        {analytics.isPending ? (
          <Skeleton className="h-96" />
        ) : analytics.isError ? (
          <PageMessage
            title="Analytics didn't load"
            detail={analytics.error.message}
            actionLabel="Try again"
            onAction={() => void analytics.refetch()}
          />
        ) : (
          <Report data={analytics.data} />
        )}
      </div>
    </div>
  )
}
