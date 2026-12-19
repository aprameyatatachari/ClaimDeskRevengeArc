import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocation, useNavigate } from 'react-router'
import { ArrowLeft, ArrowRight, LoaderCircle, RotateCw, Send } from 'lucide-react'
import { formatInr } from '@claimdesk/shared/format'

import { Button } from '@/shared/ui/button'
import { PayoutPendingNote } from '@/features/claims/components/PayoutPendingNote'
import { claimKeys } from '@/features/claims/api'
import type { ClaimDetail } from '@/features/claims/types'
import { Receipt } from '@/features/receipt'
import type { Session } from '@/features/session/api'
import { useArrival } from '@/shared/lib/motion'
import { todayIso } from '@/shared/lib/today'

import { fetchGarages, fetchMeta, fileClaim } from '../api'
import {
  customerDocuments,
  isCashless,
  STEP_TITLES,
  stepProblems,
  stepsFor,
  type StepId,
} from '../draft'
import { readReopenedClaim, readScenePhotos } from '../reopen'
import { useDraft } from '../use-draft'
import { useEstimatePreview } from '../use-estimate-preview'
import { DocumentsStep } from './DocumentsStep'
import { EstimateStep } from './EstimateStep'
import { GarageStep } from './GarageStep'
import { NcbWarningDialog } from './NcbWarningDialog'
import { ReviewStep } from './ReviewStep'
import { SubmissionStamp } from './SubmissionStamp'
import { WhatHappenedStep } from './WhatHappenedStep'

const STEP_TRAVEL_PX = 10

type Props = { session: Session }

/** The guided claim form: one short step at a time, with the payout receipt beside it. */
export function FileClaimPage({ session }: Props) {
  const policy = session.policy
  const location = useLocation()
  // A claim taken back to edit opens on "Check and send", with its photos already attached.
  const [reopened] = useState(() => readReopenedClaim(location.state))
  const [scenePhotos] = useState(() => readScenePhotos(location.state))
  const { draft, update, discard, hasSavedDraft } = useDraft(policy.policy_no)
  const [step, setStep] = useState<StepId>(reopened ? 'review' : 'what')
  const [direction, setDirection] = useState<1 | -1>(1)
  const [selectedRow, setSelectedRow] = useState<string>()
  const [photos, setPhotos] = useState<File[]>(reopened?.photos ?? scenePhotos ?? [])
  const [showProblems, setShowProblems] = useState(false)
  const [filed, setFiled] = useState<ClaimDetail | null>(null)
  const [isNcbWarningOpen, setIsNcbWarningOpen] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const receipt = useRef<HTMLElement>(null)
  const problemsAlert = useRef<HTMLDivElement>(null)
  const stepBody = useArrival<HTMLDivElement>(step, {
    x: STEP_TRAVEL_PX * direction,
    fromOpacity: 0.85,
    durationMs: 180,
    ease: 'power2.out',
    narrowOpacityOnly: true,
  })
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
      // The stamp shows the reference first; it opens the claim when it settles or is skipped.
      setFiled(claim)
    },
  })

  const steps = stepsFor(draft.claimType, { cashless })
  const index = steps.indexOf(step)
  const problems = stepProblems(step, draft, today)

  useEffect(() => {
    heading.current?.focus()
  }, [step])
  // On a phone the list of problems can sit below the fold: bring it to the reader.
  useEffect(() => {
    if (showProblems) problemsAlert.current?.focus()
  }, [showProblems])

  const goTo = (next: StepId) => {
    setShowProblems(false)
    setDirection(steps.indexOf(next) < index ? -1 : 1)
    setStep(next)
    window.scrollTo({ top: 0 })
  }
  const next = () => {
    if (problems.length > 0) return setShowProblems(true)
    goTo(steps[index + 1])
  }

  // Exact figures for what is typed now: the only ones a claim is ever sent with.
  const exact = preview.data
  const payout = exact?.payout_pending ? undefined : exact?.payout
  // The last exact figures, kept on screen while the next estimate is worked out.
  const shown = preview.settled?.preview
  const send = () => {
    // Claiming would cost more in lost bonus than it pays: let the customer decide first.
    if (exact?.ncb_advisory) return setIsNcbWarningOpen(true)
    submit.mutate(false)
  }
  const showReceipt = () => {
    receipt.current?.scrollIntoView({ block: 'start' })
    receipt.current?.focus({ preventScroll: true })
  }

  return (
    <div className="filing-page">
      {filed ? (
        <SubmissionStamp
          claimId={filed.claim_id}
          onDone={() => navigate(`/claims/${filed.claim_id}`, { state: { justFiled: true } })}
        />
      ) : null}
      {payout && exact ? (
        <NcbWarningDialog
          open={isNcbWarningOpen}
          payoutInr={payout.payout_inr}
          ncbAtStakeInr={exact.ncb_at_stake_inr}
          onSend={() => submit.mutate(true)}
          onCancel={() => setIsNcbWarningOpen(false)}
        />
      ) : null}

      <header className="filing-head">
        <p className="filing-kicker">File a claim · {policy.vehicle.make_model}</p>
        {reopened ? (
          <p className="filing-saved">
            Claim {reopened.takenBackFrom} is back with you. Change what you need, then send it
            again.
          </p>
        ) : scenePhotos && step === 'what' ? (
          <p className="filing-saved">
            What you saved at the roadside is filled in. Check it here.
          </p>
        ) : hasSavedDraft && step === 'what' ? (
          <p className="filing-saved">
            We kept what you typed last time.{' '}
            <button type="button" className="text-link" onClick={discard}>
              Start over
            </button>
          </p>
        ) : (
          <p className="filing-saved">Saved on this device as you type</p>
        )}
      </header>
      <ol aria-label="Progress" className="filing-progress">
        {steps.map((id, i) => (
          <li
            key={id}
            aria-current={i === index ? 'step' : undefined}
            data-state={i < index ? 'done' : i === index ? 'current' : 'todo'}
          >
            <span className="filing-progress-number tabular">{i + 1}</span>
            <span className="filing-progress-name">{STEP_TITLES[id]}</span>
            {i < index ? <span className="sr-only"> (done)</span> : null}
          </li>
        ))}
      </ol>

      <div className="filing-layout">
        <section aria-labelledby="step-title" className="filing-step">
          <p className="filing-count tabular">
            Step {index + 1} of {steps.length}
          </p>
          <h1 id="step-title" ref={heading} tabIndex={-1} className="filing-title">
            {STEP_TITLES[step]}
          </h1>
          <div ref={stepBody} className="mt-6">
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
                onReturn={showReceipt}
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
            <div ref={problemsAlert} tabIndex={-1} role="alert" className="form-alert mt-6">
              <p className="form-alert-title">Before you go on</p>
              <ul className="mt-1 list-inside list-disc">
                {problems.map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {submit.isError ? (
            <div role="alert" className="form-alert mt-6">
              <p className="form-alert-title">We couldn’t file your claim</p>
              <p>
                {submit.error.message}{' '}
                {photos.length
                  ? 'Your selected photos and answers are still here. You can retry.'
                  : 'Your answers are still here.'}
              </p>
            </div>
          ) : null}

          <div className="filing-actions">
            {index > 0 ? (
              <Button variant="outline" size="lg" onClick={() => goTo(steps[index - 1])}>
                <ArrowLeft aria-hidden="true" />
                Back
              </Button>
            ) : null}
            <div className="filing-actions-sum">
              {shown && !shown.payout_pending ? (
                <button type="button" className="text-link tabular" onClick={showReceipt}>
                  Estimate {formatInr(shown.payout.payout_inr)}
                </button>
              ) : null}
            </div>
            {step === 'review' ? (
              <Button
                size="lg"
                variant="signal"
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
              <Button size="lg" onClick={next}>
                Continue
                <ArrowRight aria-hidden="true" />
              </Button>
            )}
          </div>
        </section>

        <aside aria-label="Payout estimate" ref={receipt} tabIndex={-1} className="filing-receipt">
          {preview.isError ? (
            <div className="receipt-pending" role="alert">
              <p className="receipt-title">Couldn’t update the estimate</p>
              <p className="mt-2 text-sm">Your answers are safe. Try again in a moment.</p>
              <Button variant="outline" className="mt-4" onClick={() => void preview.refetch()}>
                <RotateCw aria-hidden="true" />
                Retry estimate
              </Button>
            </div>
          ) : shown?.payout_pending ? (
            <PayoutPendingNote cashless={cashless} isFiled={false} />
          ) : shown ? (
            <Receipt
              payout={shown.payout}
              source="estimate"
              title="Your payout estimate"
              meta={`${policy.vehicle.make_model} · from your policy rules`}
              compareKey={policy.policy_no}
              ncbAtStakeInr={shown.ncb_at_stake_inr}
              isUpdating={preview.updating}
              rowIds={preview.settled?.rowIds}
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
          ) : preview.updating ? (
            <p role="status" className="receipt-pending">
              Working out your estimate…
            </p>
          ) : (
            <p className="receipt-pending receipt-empty">
              Choose what happened and when, and your payout estimate appears here.
            </p>
          )}
          {preview.updating && shown ? (
            <p className="filing-updating" aria-hidden="true">
              Updating…
            </p>
          ) : null}
          {shown && !shown.policy_active ? (
            <p role="alert" className="form-alert mt-3">
              That date is outside your policy period ({policy.start_date} to {policy.end_date}). A
              claim for it won’t be payable.
            </p>
          ) : null}
          <p className="filing-receipt-note">
            An estimate from the policy rules. The final amount is confirmed after review.
          </p>
        </aside>
      </div>
    </div>
  )
}
