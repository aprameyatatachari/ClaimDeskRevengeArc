import { useQuery } from '@tanstack/react-query'
import type { Policy } from '@claimdesk/shared/api-types'
import { Link } from 'react-router'
import { formatDate, formatInr } from '@claimdesk/shared/format'

import { Progress } from '@/shared/ui/progress'
import { Skeleton } from '@/shared/ui/skeleton'
import { Term } from '@/shared/components/Term'

import { fetchPolicyHealth, policyHealthKey, type PolicyHealth } from '../api'
import { coverUsedPercent, isRenewalSoon, renewalSummary, zeroDepSummary } from '../health'

type DetailProps = { health?: PolicyHealth; isLoading: boolean; children: React.ReactNode }

/**
 * A detail line under a figure: a quiet placeholder while loading, the live number once loaded,
 * and nothing if it couldn't load (the policy's own figures above still stand).
 */
function Detail({ health, isLoading, children }: DetailProps) {
  if (isLoading) return <Skeleton className="mt-1.5 h-3.5 w-32" />
  if (!health) return null
  return <p className="policy-health-detail">{children}</p>
}

function coverDetail(health: PolicyHealth): string {
  const count = health.approved_claims_this_year
  if (count === 0) return 'Nothing claimed this policy year'
  return `${formatInr(health.idv_used_inr)} paid on ${count} claim${count === 1 ? '' : 's'}`
}

/**
 * How much of the policy is left this year: cover, the no-claim bonus, zero-dep claims and
 * renewal. The policy's own figures show at once; what this year's claims used arrives after.
 */
export function PolicyHealthCard({ policy }: { policy: Policy }) {
  const query = useQuery({
    queryKey: policyHealthKey(policy.policy_no),
    queryFn: fetchPolicyHealth,
  })
  const health = query.data

  return (
    <section aria-labelledby="policy-health-title" className="policy-health">
      <div className="policy-health-head">
        <h2 id="policy-health-title" className="policy-health-title">
          Your cover this year
        </h2>
        <p className="policy-health-period tabular">
          {formatDate(policy.start_date)} to {formatDate(policy.end_date)}
        </p>
      </div>
      <dl className="policy-facts">
        <div>
          <dt>
            Cover left · <Term term="IDV" />
          </dt>
          <dd className="tabular">{formatInr(health?.idv_left_inr ?? policy.idv_inr)}</dd>
          {health ? (
            <Progress
              value={coverUsedPercent(health)}
              aria-label={`${coverUsedPercent(health)}% of this year's cover used`}
              className="policy-health-meter"
            />
          ) : null}
          <Detail health={health} isLoading={query.isPending}>
            {health ? coverDetail(health) : null}
          </Detail>
        </div>
        <div>
          <dt>
            <Term term="NCB">No-claim bonus</Term>
          </dt>
          <dd className="tabular">{policy.ncb_percent}%</dd>
          <Detail health={health} isLoading={query.isPending}>
            {health && health.ncb_value_inr > 0
              ? `Worth ${formatInr(health.ncb_value_inr)} off your renewal`
              : 'Grows with each claim-free year'}
          </Detail>
        </div>
        <div>
          <dt>
            <Term term="zero-dep">Zero-dep add-on</Term>
          </dt>
          <dd>
            {health ? zeroDepSummary(health) : policy.zero_dep_addon ? 'Included' : 'Not included'}
          </dd>
          <Detail health={health} isLoading={query.isPending}>
            {health?.zero_dep_claims_left
              ? 'Full part prices, no depreciation'
              : 'Parts are paid after depreciation'}
          </Detail>
        </div>
        <div>
          <dt>Policy ends</dt>
          <dd className="tabular">{formatDate(policy.end_date)}</dd>
          <Detail health={health} isLoading={query.isPending}>
            {health ? (
              <span data-soon={isRenewalSoon(health) || undefined}>{renewalSummary(health)}</span>
            ) : null}
          </Detail>
        </div>
      </dl>
      <p className="policy-health-check">
        Not sure a repair is worth a claim?{' '}
        <Link to="/should-i-claim" className="text-link">
          Check before you file
        </Link>
      </p>
    </section>
  )
}
