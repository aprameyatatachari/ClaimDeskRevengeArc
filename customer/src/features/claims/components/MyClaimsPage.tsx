import { RegistrationPlate } from '@claimdesk/shared/desk/RegistrationPlate'
import { TicketStub } from '@claimdesk/shared/desk/TicketStub'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ArrowRight, MessageSquareText, Plus } from 'lucide-react'
import { agentsStatusKey, fetchAgentsStatus } from '@claimdesk/shared/agents'
import { CLAIM_TYPE_LABELS, formatDate, formatDateTime, formatInr } from '@claimdesk/shared/format'

import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'
import { PageMessage } from '@/shared/components/PageMessage'
import { Term } from '@/shared/components/Term'
import type { Session } from '@/features/session/api'
import { NeonVehicle, type ClaimMark } from '@/features/vehicle-art'

import { claimKeys, fetchMyClaims } from '../api'
import type { ClaimSummary } from '../types'
import { isOpen, orderForHome } from '../claim-journey'
import { useClaimMorph } from '../use-claim-morph'
import { ClaimRoad } from './ClaimRoad'
import { StatusStamp } from './StatusStamp'

type TicketProps = {
  claim: ClaimSummary
  /** Lit when the claim's mark on the vehicle is hovered or focused. */
  isActive: boolean
  onActivate: (claimId: string | null) => void
}

/** One claim as a paper ticket: a stub with the claim number, the body with where it stands. */
function ClaimTicket({ claim, isActive, onActivate }: TicketProps) {
  const morph = useClaimMorph(claim.claim_id)
  // No estimate yet: the payout is unknown, not ₹0.
  const amount = claim.payout_pending
    ? null
    : (claim.approved_amount_inr ?? claim.estimated_payable_inr)
  const yourMove = claim.next_action.owner === 'customer'
  return (
    <li
      className="ticket group grid grid-cols-[6.5rem_1fr] sm:grid-cols-[8.5rem_1fr]"
      data-active={isActive ? '' : undefined}
      style={{ viewTransitionName: morph.ticket }}
      onPointerEnter={() => onActivate(claim.claim_id)}
      onPointerLeave={() => onActivate(null)}
      onFocus={() => onActivate(claim.claim_id)}
      onBlur={() => onActivate(null)}
    >
      <TicketStub reference={claim.claim_id} date={claim.incident_date} />
      <div className="ticket-perforation grid gap-x-4 gap-y-2 p-3 pl-5 sm:grid-cols-[1fr_auto] sm:p-4 sm:pl-6">
        <div>
          <StatusStamp
            status={claim.status}
            label={claim.status_label}
            style={{ viewTransitionName: morph.stamp }}
          />
          <p
            className="mt-2 w-fit text-xl font-extrabold tracking-tight"
            style={{ viewTransitionName: morph.title }}
          >
            <Link
              to={`/claims/${claim.claim_id}`}
              viewTransition
              className="after:absolute after:inset-0 focus-visible:outline-none"
            >
              {CLAIM_TYPE_LABELS[claim.claim_type]}
            </Link>
          </p>
          <p className="mt-1 text-sm">
            {yourMove ? (
              <Link
                to={`/claims/${claim.claim_id}${claim.status === 'needs_documents' ? '#missing-title' : '#next-title'}`}
                className="bg-marker relative z-10 px-1 font-bold underline underline-offset-2"
              >
                {claim.next_action.title}
              </Link>
            ) : (
              claim.next_action.title
            )}
          </p>
          <p className="text-graphite mt-1 text-xs">
            {
              {
                customer: 'Your turn',
                ops: 'With the claims team',
                garage: 'With the garage',
                none: 'Complete',
              }[claim.next_action.owner]
            }
            {claim.next_action.due_at ? ` · Due ${formatDateTime(claim.next_action.due_at)}` : ''}
          </p>
          <ClaimRoad status={claim.status} />
        </div>
        <div className="flex items-center gap-4 sm:justify-end">
          {amount !== null ? (
            <span className="tabular text-2xl font-black">{formatInr(amount)}</span>
          ) : null}
          <ArrowRight
            aria-hidden="true"
            className="size-5 transition-transform duration-150 group-hover:translate-x-1"
          />
        </div>
      </div>
    </li>
  )
}

/** Home after sign-in: your policy at a glance and every claim on it. */
export function MyClaimsPage({ session }: { session: Session }) {
  const claims = useQuery({ queryKey: claimKeys.all, queryFn: fetchMyClaims })
  const agents = useQuery({ queryKey: agentsStatusKey, queryFn: fetchAgentsStatus })
  const [activeClaimId, setActiveClaimId] = useState<string | null>(null)
  const { policy } = session
  const ordered = orderForHome(claims.data ?? [])
  const open = ordered.filter((claim) => isOpen(claim.status))
  const marks: ClaimMark[] = open.map((claim) => ({
    claimId: claim.claim_id,
    type: claim.claim_type,
    label: `${claim.claim_id}, ${CLAIM_TYPE_LABELS[claim.claim_type]}: ${claim.next_action.title}`,
    href: `/claims/${claim.claim_id}`,
  }))

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 md:py-12">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="text-headline md:text-display font-black">
            {policy.holder_first_name}’s claims
          </h1>
          <p className="text-graphite mt-2 text-lg">
            {open.length === 0
              ? 'No open claims. We hope it stays that way.'
              : `${open.length} open claim${open.length === 1 ? '' : 's'}. Here's where each one stands.`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {agents.data?.enabled ? (
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-ink h-12 border-2 px-5 text-base font-bold"
            >
              <Link to="/assistant">
                <MessageSquareText aria-hidden="true" />
                Tell us in your words
              </Link>
            </Button>
          ) : null}
          <Button asChild size="lg" className="h-12 px-5 text-base font-bold">
            <Link to="/claims/new">
              <Plus aria-hidden="true" />
              Start a claim
            </Link>
          </Button>
        </div>
      </div>

      <section className="vehicle-horizon mt-8" aria-label="Your vehicle">
        <NeonVehicle
          makeModel={policy.vehicle.make_model}
          marks={marks}
          activeClaimId={activeClaimId}
          onActivate={setActiveClaimId}
        />
        <div className="vehicle-horizon-copy">
          <p className="text-sm">Policy {policy.policy_no}</p>
          <h2 className="my-1 text-2xl font-bold">{policy.vehicle.make_model}</h2>
          <RegistrationPlate number={policy.vehicle.reg_no} />
        </div>
      </section>
      <dl className="border-ink bg-hairline grid grid-cols-2 gap-px border-2 sm:grid-cols-3">
        {[
          ['Covered up to', formatInr(policy.idv_inr), 'IDV'],
          ['Renewal discount', `${policy.ncb_percent}%`, 'NCB'],
          [
            'Zero-dep add-on',
            policy.zero_dep_addon ? 'Yes' : 'No',
            `Until ${formatDate(policy.end_date)}`,
          ],
        ].map(([label, value, note]) => (
          <div key={label} className="bg-paper p-4">
            <dt className="text-graphite text-xs font-bold tracking-[0.06em] uppercase">{label}</dt>
            <dd className="mt-1 text-lg font-extrabold">{value}</dd>
            <dd className="text-graphite text-xs">
              {note === 'IDV' ? (
                <Term term="IDV" />
              ) : note === 'NCB' ? (
                <Term term="NCB">No-claim bonus</Term>
              ) : (
                note
              )}
            </dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="claims-title" className="mt-12">
        <h2 id="claims-title" className="text-2xl font-black tracking-tight">
          Your claims
        </h2>
        {claims.isPending ? (
          <div className="mt-4 space-y-3">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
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
          <div className="border-ink mt-4 border-2 border-dashed p-6">
            <p className="font-bold">Nothing filed on this policy yet.</p>
            <p className="text-graphite mt-1 text-sm">
              When you start a claim it appears here, with what happens next and what we need from
              you.
            </p>
          </div>
        ) : (
          <ul className="mt-4 grid gap-4 2xl:grid-cols-2">
            {ordered.map((claim) => (
              <ClaimTicket
                key={claim.claim_id}
                claim={claim}
                isActive={claim.claim_id === activeClaimId}
                onActivate={setActiveClaimId}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
