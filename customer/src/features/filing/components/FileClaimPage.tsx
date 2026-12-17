import { useViewArrival } from '@claimdesk/shared/motion'
import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { ArrowLeft, ArrowRight, LoaderCircle, Send } from 'lucide-react'
import { formatInr } from '@claimdesk/shared/format'

import { Button } from '@/shared/ui/button'
import { PayoutPendingNote } from '@/features/claims/components/PayoutPendingNote'
import { PayoutReceipt } from '@/features/claims/components/PayoutReceipt'
import { claimKeys } from '@/features/claims/api'
import type { Session } from '@/features/session/api'
import { cn } from '@/shared/lib/utils'

import { fetchGarages, fetchMeta, fileClaim } from '../api'
import {
  customerDocuments,
  isCashless,
  STEP_TITLES,
  stepProblems,
  stepsFor,
  type StepId,
} from '../draft'
import { useDraft } from '../use-draft'
import type { ClaimDetail } from '@/features/claims/types'
import { PostingAnimation } from './posting/PostingAnimation'
import { useEstimatePreview } from '../use-estimate-preview'
import { DocumentsStep } from './DocumentsStep'
import { EstimateStep } from './EstimateStep'
import { GarageStep } from './GarageStep'
import { NcbWarningDialog } from './NcbWarningDialog'
import { ReviewStep } from './ReviewStep'
import { WhatHappenedStep } from './WhatHappenedStep'

function todayIso(): string {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

type Props = { session: Session }

/** The guided claim form: five short steps with the payout visible the whole way. */
export function FileClaimPage({ session }: Props) {
  const policy = session.policy
  const { draft, update, discard, hasSavedDraft } = useDraft(policy.policy_no)
  const [step, setStep] = useState<StepId>('what')
  const [selectedRow, setSelectedRow] = useState<string>()
  const [receiptOpen, setReceiptOpen] = useState(false)
  const receipt = useRef<HTMLElement>(null)
  const stepArrival = useViewArrival<HTMLDivElement>(step, 8)
  const [photos, setPhotos] = useState<File[]>([])
  const [showProblems, setShowProblems] = useState(false)
  const [posted, setPosted] = useState<ClaimDetail | null>(null)
  const [isNcbWarningOpen, setIsNcbWarningOpen] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const today = todayIso()

  const meta = useQuery({ queryKey: ['meta'], queryFn: fetchMeta, staleTime: Infinity })
  const garages = useQuery({ queryKey: ['garages'], queryFn: fetchGarages, staleTime: Infinity })
  const garage = garages.data?.find((option) => option.garage_id === draft.garageId)
  const cashless = isCashless(draft, garage)
  const preview = useEstimatePreview(draft, cashless, policy.policy_no)
  const required = customerDocuments(
    draft.claimType ? (meta.data?.required_documents[draft.claimType] ?? []) : [],
    { cashless },
  )

  const submit = useMutation({
    mutationFn: (ncbAcknowledged: boolean) =>
      fileClaim(draft, photos, { ncbAcknowledged, cashless }),
    onSuccess: (claim) => {
      discard()
      void queryClient.invalidateQueries({ queryKey: claimKeys.all })
      // The letterbox animation plays first; it opens the claim when it finishes.
      setPosted(claim)
    },
  })

  const steps = stepsFor(draft.claimType, { cashless })
  const index = steps.indexOf(step)
  const problems = stepProblems(step, draft, today)

  useEffect(() => {
    heading.current?.focus()
  }, [step])

  const goTo = (next: StepId) => {
    setShowProblems(false)
    setStep(next)
    window.scrollTo({ top: 0 })
  }
  const next = () => {
    if (problems.length > 0) return setShowProblems(true)
    goTo(steps[index + 1])
  }

  const isPayoutPending = preview.data?.payout_pending === true
  // No estimate yet means no payout figure: never show ₹0.
  const payout = isPayoutPending ? undefined : preview.data?.payout
  const send = () => {
    // Claiming would cost more in lost bonus than it pays: let the customer decide first.
    if (preview.data?.ncb_advisory) return setIsNcbWarningOpen(true)
    submit.mutate(false)
  }
  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 pb-32 md:pb-16">
      {posted ? (
        <PostingAnimation
          claim={posted}
          onDone={() => navigate(`/claims/${posted.claim_id}`, { state: { justFiled: true } })}
        />
      ) : null}
      {payout && preview.data ? (
        <NcbWarningDialog
          open={isNcbWarningOpen}
          payoutInr={payout.payout_inr}
          ncbAtStakeInr={preview.data.ncb_at_stake_inr}
          onSend={() => submit.mutate(true)}
          onCancel={() => setIsNcbWarningOpen(false)}
        />
      ) : null}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-bold">
          Step {index + 1} of {steps.length}
        </p>
        {hasSavedDraft && step === 'what' ? (
          <p className="text-graphite text-sm">
            We kept what you typed last time.{' '}
            <button type="button" className="font-bold underline" onClick={discard}>
              Start over
            </button>
          </p>
        ) : (
          <p className="text-graphite text-xs">Saved on this device as you type</p>
        )}
      </div>
      <ol aria-label="Progress" className="mt-2 grid auto-cols-fr grid-flow-col gap-1">
        {steps.map((id, i) => (
          <li key={id} className={cn('h-2', i <= index ? 'bg-ink' : 'bg-paper-3')}>
            <span className="sr-only">
              {STEP_TITLES[id]} {i < index ? '(done)' : i === index ? '(current)' : ''}
            </span>
          </li>
        ))}
      </ol>

      <div className="mt-8 grid gap-10 md:grid-cols-[minmax(0,1fr)_minmax(16rem,32%)]">
        <section aria-labelledby="step-title" className="min-w-0">
          <h1
            id="step-title"
            ref={heading}
            tabIndex={-1}
            className="text-headline font-black outline-none"
          >
            {STEP_TITLES[step]}
          </h1>
          <div ref={stepArrival} className="mt-6">
            {step === 'what' ? (
              <WhatHappenedStep
                draft={draft}
                update={update}
                requiredDocuments={meta.data?.required_documents}
                today={today}
              />
            ) : null}
            {step === 'garage' ? (
              <GarageStep draft={draft} update={update} homeCity={policy.city} />
            ) : null}
            {step === 'estimate' ? (
              <EstimateStep
                draft={draft}
                update={update}
                selectedRow={selectedRow}
                onReturn={() => receipt.current?.querySelector('summary')?.focus()}
              />
            ) : null}
            {step === 'documents' ? (
              <DocumentsStep
                draft={draft}
                update={update}
                required={required}
                photos={photos}
                onPhotosChange={setPhotos}
              />
            ) : null}
            {step === 'review' ? (
              <ReviewStep
                draft={draft}
                garage={garage}
                cashless={cashless}
                required={required}
                photoCount={photos.length}
                onEdit={goTo}
              />
            ) : null}
          </div>

          {showProblems && problems.length > 0 ? (
            <div role="alert" className="border-alarm bg-alarm-soft mt-6 border-2 p-4 text-sm">
              <p className="text-alarm font-bold">Before you go on:</p>
              <ul className="mt-1 list-inside list-disc">
                {problems.map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {submit.isError ? (
            <div role="alert" className="border-alarm bg-alarm-soft mt-6 border-2 p-4 text-sm">
              <p className="text-alarm font-bold">We couldn't file your claim</p>
              <p>
                {submit.error.message}{' '}
                {photos.length
                  ? 'Your selected photos and answers are still here. You can retry.'
                  : 'Your answers are still here.'}
              </p>
            </div>
          ) : null}

          <div className="border-ink bg-paper fixed inset-x-0 bottom-0 z-10 flex items-center gap-2 border-t-2 p-3 pb-[max(.75rem,env(safe-area-inset-bottom))] md:static md:mt-10 md:border-0 md:p-0">
            {index > 0 ? (
              <Button
                variant="outline"
                className="border-ink h-12 border-2 px-4 font-bold"
                onClick={() => goTo(steps[index - 1])}
              >
                <ArrowLeft aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">Back</span>
              </Button>
            ) : null}
            <div className="flex-1 text-sm md:hidden">
              {payout ? (
                <>
                  <button
                    type="button"
                    className="tabular text-left font-bold underline"
                    onClick={() => {
                      const details = receipt.current?.querySelector('details')
                      if (details) {
                        details.open = true
                        details.querySelector('summary')?.focus()
                      }
                      receipt.current?.scrollIntoView({ block: 'center' })
                    }}
                  >
                    Why {formatInr(payout.payout_inr)}?
                  </button>
                </>
              ) : null}
            </div>
            {step === 'review' ? (
              <Button
                className="h-12 px-6 text-base font-bold"
                disabled={submit.isPending || preview.updating || preview.isError}
                onClick={send}
              >
                {submit.isPending ? (
                  <LoaderCircle aria-hidden="true" className="animate-spin" />
                ) : (
                  <Send aria-hidden="true" />
                )}
                {submit.isPending && photos.length ? 'Uploading photos…' : 'Send my claim'}
              </Button>
            ) : (
              <Button className="h-12 px-6 text-base font-bold" onClick={next}>
                Continue
                <ArrowRight aria-hidden="true" />
              </Button>
            )}
          </div>
        </section>

        <aside
          aria-label="Payout estimate"
          ref={receipt}
          className="min-w-0 scroll-mb-28 self-start md:sticky md:top-6"
        >
          {preview.isError ? (
            <div className="receipt-sheet p-4" role="alert">
              <p>Couldn’t update the payout estimate.</p>
              <Button variant="outline" onClick={() => void preview.refetch()}>
                Retry estimate
              </Button>
            </div>
          ) : preview.updating ? (
            <p role="status" className="receipt-sheet p-4">
              Updating estimate…
            </p>
          ) : isPayoutPending ? (
            <PayoutPendingNote cashless={cashless} isFiled={false} />
          ) : payout ? (
            <PayoutReceipt
              open={receiptOpen}
              onOpenChange={setReceiptOpen}
              previousQuote={preview.previousQuote}
              payout={payout}
              ncbAtStakeInr={preview.data?.ncb_at_stake_inr}
              rowIds={preview.rows.map((line) => line.rowId)}
              selectedRow={selectedRow}
              onSelectRow={
                step === 'estimate'
                  ? (id) => {
                      setSelectedRow(id)
                      document.getElementById(`item-${id}`)?.focus()
                    }
                  : undefined
              }
            />
          ) : (
            <div className="border-ink text-graphite border-2 border-dashed p-5 text-sm">
              Choose what happened and when, and your payout estimate appears here.
            </div>
          )}
          {preview.data && !preview.data.policy_active ? (
            <p className="border-alarm text-alarm mt-3 border-2 p-3 text-sm font-semibold">
              That date is outside your policy period ({policy.start_date} to {policy.end_date}). A
              claim for it won't be payable.
            </p>
          ) : null}
          <p className="text-graphite mt-3 text-xs">
            An estimate from the policy rules. The final amount is confirmed after review.
          </p>
        </aside>
      </div>
    </div>
  )
}
