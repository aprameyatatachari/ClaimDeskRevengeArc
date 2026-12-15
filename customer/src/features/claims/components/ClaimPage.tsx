import { useEffect } from 'react'
import { TicketStub } from '@claimdesk/shared/desk/TicketStub'
import { Link, useLocation, useParams } from 'react-router'
import { ArrowLeft, CircleCheck } from 'lucide-react'
import { CLAIM_TYPE_LABELS, documentLabel, formatInr } from '@claimdesk/shared/format'

import { Skeleton } from '@/shared/ui/skeleton'
import { PageMessage } from '@/shared/components/PageMessage'

import { useClaim } from '../use-claim'
import { AddMissingPanel } from './AddMissingPanel'
import { ClaimTimeline } from './ClaimTimeline'
import { MessagesList } from './MessagesList'
import { NcbDecisionPanel } from './NcbDecisionPanel'
import { NextStepPanel } from './NextStepPanel'
import { PayoutPendingNote } from './PayoutPendingNote'
import { PayoutReceipt } from './PayoutReceipt'
import { StatusStamp } from './StatusStamp'
import { WithdrawButton } from './WithdrawButton'

/** One claim: where it stands, what's needed, the money, and its history. */
export function ClaimPage() {
  const { claimId = '' } = useParams()
  const location = useLocation()
  const justFiled = (location.state as { justFiled?: boolean } | null)?.justFiled === true
  const claim = useClaim(claimId)

  useEffect(() => {
    if (claim.isSuccess) {
      const target = ['#missing-title', '#next-title'].includes(location.hash)
        ? location.hash.slice(1)
        : 'claim-heading'
      const heading = document.getElementById(target) ?? document.getElementById('claim-heading')
      heading?.focus()
    }
  }, [claim.isSuccess, claimId, location.hash])

  if (claim.isPending)
    return (
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-8">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40" />
        <Skeleton className="h-64" />
      </div>
    )
  if (claim.isError)
    return (
      <div className="mx-auto max-w-6xl px-4 py-8">
        <PageMessage
          title="We couldn't open this claim"
          detail={claim.error.message}
          actionLabel="Try again"
          onAction={() => void claim.refetch()}
        />
      </div>
    )

  const data = claim.data
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:py-10">
      <Link
        to="/"
        className="inline-flex items-center gap-1 text-sm font-bold underline-offset-4 hover:underline"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        All claims
      </Link>
      {justFiled ? (
        <p
          role="status"
          className="bg-mint text-mint-ink mt-4 flex items-center gap-2 p-4 font-bold"
        >
          <CircleCheck aria-hidden="true" className="size-5" />
          Claim {data.claim_id} is filed. We've sent you a copy of everything below.
        </p>
      ) : null}
      <header className="ticket mt-4 flex flex-wrap items-center gap-4 pr-4">
        <TicketStub reference={data.claim_id} date={data.incident_date} />
        <div>
          <p className="text-graphite text-sm">{data.garage?.name}</p>
          <h1 id="claim-heading" tabIndex={-1} className="text-headline mt-1 font-black">
            {CLAIM_TYPE_LABELS[data.claim_type]}
          </h1>
        </div>
        <StatusStamp status={data.status} label={data.status_label} size="lg" />
      </header>

      <div className="mt-6 grid gap-8 md:grid-cols-[1fr_22rem] lg:grid-cols-[1fr_24rem]">
        <div className="space-y-8">
          <NextStepPanel claim={data} />
          {data.needs_ncb_decision ? <NcbDecisionPanel claim={data} /> : null}
          {data.can_upload && data.documents.missing.length > 0 ? (
            <AddMissingPanel claim={data} />
          ) : null}
          <ClaimTimeline entries={data.timeline} />
          <MessagesList messages={data.messages} />
        </div>

        <aside className="space-y-6 md:sticky md:top-6 md:self-start">
          {data.payout_pending && data.payout ? (
            <PayoutPendingNote cashless={data.garage?.network === true} isFiled />
          ) : data.payout ? (
            <PayoutReceipt payout={data.payout} approvedAmountInr={data.approved_amount_inr} />
          ) : (
            <div className="border-ink border-2 p-5">
              <p className="text-sm font-bold">Payout</p>
              <p className="text-graphite mt-1 text-sm">
                {data.status === 'under_review'
                  ? 'A claims handler is checking the details. You will see the amount once they decide.'
                  : 'No payout for this claim.'}
              </p>
              {data.approved_amount_inr ? (
                <p className="tabular mt-2 text-3xl font-black">
                  {formatInr(data.approved_amount_inr)}
                </p>
              ) : null}
            </div>
          )}
          <section aria-labelledby="docs-title" className="border-ink border-2 p-5">
            <h2 id="docs-title" className="text-sm font-extrabold tracking-[0.06em] uppercase">
              Documents
            </h2>
            <ul className="mt-2 space-y-1.5 text-sm">
              {data.documents.required.map((doc) => {
                const missing = data.documents.missing.includes(doc)
                return (
                  <li key={doc} className="flex justify-between gap-3">
                    <span>{documentLabel(doc)}</span>
                    <span
                      className={missing ? 'bg-marker px-1.5 font-bold' : 'text-mint-ink font-bold'}
                    >
                      {missing ? 'Needed' : 'Received'}
                    </span>
                  </li>
                )
              })}
            </ul>
          </section>
          {data.photos.length > 0 ? (
            <section aria-labelledby="photos-title">
              <h2 id="photos-title" className="text-sm font-extrabold tracking-[0.06em] uppercase">
                Received photos
              </h2>
              <ul className="mt-2 grid grid-cols-3 gap-2">
                {data.photos.map((photo) => (
                  <li key={photo.photo_id} className="border-ink aspect-square border-2">
                    <a href={photo.url} target="_blank" rel="noreferrer">
                      <img
                        src={photo.url}
                        alt={photo.filename}
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {data.can_withdraw ? <WithdrawButton claimId={data.claim_id} /> : null}
        </aside>
      </div>
    </div>
  )
}
