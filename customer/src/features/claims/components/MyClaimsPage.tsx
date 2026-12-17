import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ArrowRight, MessageSquareText, Plus } from 'lucide-react'

import { agentsStatusKey, fetchAgentsStatus } from '@claimdesk/shared/agents'
import { RegistrationPlate } from '@claimdesk/shared/desk/RegistrationPlate'
import { CLAIM_TYPE_LABELS, formatDate, formatDateTime, formatInr } from '@claimdesk/shared/format'

import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'
import { PageMessage } from '@/shared/components/PageMessage'
import { Term } from '@/shared/components/Term'
import type { Session } from '@/features/session/api'
import { PolicySwitcher } from '@/features/session/components/PolicySwitcher'

import { claimKeys, fetchMyClaims } from '../api'
import type { ClaimSummary } from '../types'
import { isOpen, orderForHome } from '../claim-journey'
import { ClaimAmount } from './ClaimAmount'
import { OWNER_LABEL } from '../next-action-owner'
import { ClaimStatus } from './ClaimStatus'
import { VehicleDrawing } from './VehicleDrawing'

const actionHref = (claim: ClaimSummary) =>
  `/claims/${claim.claim_id}${claim.status === 'needs_documents' ? '#missing-title' : '#next-title'}`

/** A claim the customer must act on, with its one action in reach. */
function ActionCard({ claim }: { claim: ClaimSummary }) {
  return (
    <li className="action-card">
      <div className="min-w-0">
        <p className="action-card-meta">
          <span className="tabular">{claim.claim_id}</span> · {CLAIM_TYPE_LABELS[claim.claim_type]}
        </p>
        <p className="action-card-title">{claim.next_action.title}</p>
        {claim.next_action.due_at ? (
          <p className="action-card-due">
            Please do this by {formatDateTime(claim.next_action.due_at)}
          </p>
        ) : null}
      </div>
      <Button asChild variant="signal">
        <Link to={actionHref(claim)}>
          Do this now <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
    </li>
  )
}

/** One claim as a row: identifier, incident, status, who acts next, and the money. */
function ClaimRow({ claim }: { claim: ClaimSummary }) {
  return (
    <li className="claim-row">
      <div className="claim-row-id">
        <Link to={`/claims/${claim.claim_id}`} className="claim-row-link tabular">
          {claim.claim_id}
        </Link>
        <span>{formatDate(claim.incident_date)}</span>
      </div>
      <div className="claim-row-what">
        <p className="font-semibold">{CLAIM_TYPE_LABELS[claim.claim_type]}</p>
        <p className="claim-row-desc">{claim.description}</p>
      </div>
      <div className="claim-row-status">
        <ClaimStatus status={claim.status} label={claim.status_label} />
      </div>
      <div className="claim-row-next">
        <span className="claim-row-label">Next</span>
        <span>{OWNER_LABEL[claim.next_action.owner]}</span>
      </div>
      <div className="claim-row-amount">
        <ClaimAmount claim={claim} />
      </div>
      <ArrowRight aria-hidden="true" className="claim-row-arrow" />
    </li>
  )
}

/** Home after sign-in: the active vehicle, anything that needs the customer, then every claim. */
export function MyClaimsPage({ session }: { session: Session }) {
  const claims = useQuery({ queryKey: claimKeys.all, queryFn: fetchMyClaims })
  const agents = useQuery({ queryKey: agentsStatusKey, queryFn: fetchAgentsStatus })
  const { policy } = session
  const ordered = orderForHome(claims.data ?? [])
  const yourTurn = ordered.filter(
    (claim) => isOpen(claim.status) && claim.next_action.owner === 'customer',
  )
  const openCount = ordered.filter((claim) => isOpen(claim.status)).length

  return (
    <div className="desk-page">
      <section className="vehicle-panel" aria-labelledby="vehicle-title">
        <div className="vehicle-panel-copy">
          <p className="vehicle-panel-hello">{policy.holder_first_name}’s claims</p>
          <h1 id="vehicle-title" className="vehicle-panel-title">
            {policy.vehicle.make_model}
          </h1>
          <div className="vehicle-panel-ids">
            <RegistrationPlate number={policy.vehicle.reg_no} />
            <span>Policy {policy.policy_no}</span>
          </div>
          <div className="vehicle-panel-actions">
            <Button asChild variant="signal" size="lg">
              <Link to="/claims/new">
                <Plus aria-hidden="true" />
                Start a claim
              </Link>
            </Button>
            {agents.data?.enabled ? (
              <Button asChild variant="outline" size="lg" className="on-dark">
                <Link to="/assistant">
                  <MessageSquareText aria-hidden="true" />
                  Tell us in your words
                </Link>
              </Button>
            ) : null}
          </div>
        </div>
        <VehicleDrawing makeModel={policy.vehicle.make_model} />
        {session.policies.length > 1 ? (
          <div className="vehicle-panel-switch">
            <span>Showing</span>
            <PolicySwitcher session={session} />
          </div>
        ) : null}
      </section>

      <dl className="policy-facts">
        <div>
          <dt>
            Covered up to · <Term term="IDV" />
          </dt>
          <dd className="tabular">{formatInr(policy.idv_inr)}</dd>
        </div>
        <div>
          <dt>
            <Term term="NCB">No-claim bonus</Term>
          </dt>
          <dd className="tabular">{policy.ncb_percent}%</dd>
        </div>
        <div>
          <dt>
            <Term term="zero-dep">Zero-dep add-on</Term>
          </dt>
          <dd>{policy.zero_dep_addon ? 'Included' : 'Not included'}</dd>
        </div>
        <div>
          <dt>Policy ends</dt>
          <dd className="tabular">{formatDate(policy.end_date)}</dd>
        </div>
      </dl>

      {yourTurn.length > 0 ? (
        <section aria-labelledby="your-turn-title" className="desk-section">
          <h2 id="your-turn-title" className="desk-h2">
            Waiting on you
          </h2>
          <ul className="action-cards">
            {yourTurn.map((claim) => (
              <ActionCard key={claim.claim_id} claim={claim} />
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="claims-title" className="desk-section">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="claims-title" className="desk-h2">
            All claims on this vehicle
          </h2>
          {claims.isSuccess ? (
            <p className="text-graphite text-sm">
              {openCount === 0 ? 'No open claims.' : `${openCount} open`} · {claims.data.length} in
              total
            </p>
          ) : null}
        </div>
        {claims.isPending ? (
          <div className="mt-4 space-y-2">
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </div>
        ) : claims.isError ? (
          <div className="mt-4">
            <PageMessage
              title="We couldn't load your claims"
              detail={claims.error.message}
              actionLabel="Try again"
              onAction={() => void claims.refetch()}
            />
          </div>
        ) : claims.data.length === 0 ? (
          <div className="empty-note">
            <p className="font-semibold">Nothing filed on this vehicle yet.</p>
            <p className="text-graphite mt-1 text-sm">
              When you start a claim it appears here, with what happens next and what we need from
              you.
            </p>
          </div>
        ) : (
          <ul className="claim-rows">
            {ordered.map((claim) => (
              <ClaimRow key={claim.claim_id} claim={claim} />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
