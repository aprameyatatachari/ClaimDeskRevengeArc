import { useState } from 'react'
import { useNavigate } from 'react-router'
import type { ClaimType } from '@claimdesk/shared/api-types'
import { CLAIM_TYPE_LABELS } from '@claimdesk/shared/format'
import { ArrowRight, RotateCw } from 'lucide-react'

import { EstimateStep } from '@/features/filing/components/EstimateStep'
import { DEFAULT_CAUSE, EMPTY_DRAFT, type ClaimDraft } from '@/features/filing/draft'
import { beginDraft } from '@/features/filing/use-draft'
import { useEstimatePreview } from '@/features/filing/use-estimate-preview'
import { Receipt } from '@/features/receipt'
import type { Session } from '@/features/session/api'
import { todayIso } from '@/shared/lib/today'
import { Button } from '@/shared/ui/button'
import { Field, FieldLabel } from '@/shared/ui/field'
import { Input } from '@/shared/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/shared/ui/tabs'

import { judgeClaim } from '../verdict'
import { VerdictPanel } from './VerdictPanel'

// A stolen car is always worth claiming for, so only repairs are weighed here.
const REPAIR_TYPES: ClaimType[] = ['accident', 'flood', 'glass']

function firstQuestion(): ClaimDraft {
  return {
    ...EMPTY_DRAFT,
    claimType: 'accident',
    incidentDate: todayIso(),
    estimate: [{ item: 'Repair', part_type: 'metal', amount_inr: 0, rowId: crypto.randomUUID() }],
  }
}

/** "Should I claim?": weigh a repair against the bonus it would cost, without filing anything. */
export function ClaimCheckPage({ session }: { session: Session }) {
  const { policy } = session
  const navigate = useNavigate()
  const [draft, setDraft] = useState(firstQuestion)
  const update = (changes: Partial<ClaimDraft>) =>
    setDraft((current) => ({ ...current, ...changes }))
  const preview = useEstimatePreview(draft, false, policy.policy_no)
  const shown = preview.settled?.preview
  const verdict = shown ? judgeClaim(shown) : { kind: 'unknown' as const }

  const startClaim = () => {
    const { claimType, incidentDate } = draft
    const cause = claimType ? DEFAULT_CAUSE[claimType] : ''
    beginDraft(policy.policy_no, { claimType, incidentDate, cause, estimate: preview.rows })
    navigate('/claims/new')
  }

  return (
    <div className="filing-page">
      <h1 className="filing-title">Should I claim?</h1>
      <p className="text-graphite mt-3 max-w-prose">
        A paid claim resets your no-claim bonus, so a small repair can cost more than it pays. Check
        here first. Nothing is filed or saved.
      </p>
      <div className="filing-layout">
        <section aria-label="The repair" className="filing-step">
          <div className="claim-check-fields">
            <Field>
              <p id="check-type" className="text-sm font-semibold">
                What was damaged?
              </p>
              <Tabs
                value={draft.claimType ?? ''}
                onValueChange={(value) => update({ claimType: value as ClaimType })}
              >
                <TabsList variant="ink" aria-labelledby="check-type">
                  {REPAIR_TYPES.map((type) => (
                    <TabsTrigger key={type} value={type} className="whitespace-normal">
                      {CLAIM_TYPE_LABELS[type]}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </Field>
            <Field>
              <FieldLabel htmlFor="check-date">When did it happen?</FieldLabel>
              <Input
                id="check-date"
                type="date"
                max={todayIso()}
                value={draft.incidentDate}
                onChange={(event) => update({ incidentDate: event.target.value })}
                className="h-11 max-w-56"
              />
            </Field>
          </div>
          <EstimateStep
            draft={draft}
            update={update}
            onReturn={() => undefined}
            intro="What would the repair cost? One rough figure works. Split it by part for a closer answer, because plastic and metal lose value differently."
          />
        </section>

        <aside aria-label="The answer" className="filing-receipt">
          {preview.isError ? (
            <div role="alert" className="receipt-pending">
              <p className="receipt-title">We couldn’t work this out</p>
              <p className="mt-2 text-sm">{preview.error.message}</p>
              <Button variant="outline" className="mt-4" onClick={() => void preview.refetch()}>
                <RotateCw aria-hidden="true" />
                Try again
              </Button>
            </div>
          ) : (
            <>
              <div role="status" aria-busy={preview.updating} className="claim-check-verdict">
                <VerdictPanel verdict={verdict} />
              </div>
              {shown && !shown.payout_pending ? (
                <Receipt
                  payout={shown.payout}
                  source="estimate"
                  title="How the payout adds up"
                  meta={`${policy.vehicle.make_model} · from your policy rules`}
                  compareKey={policy.policy_no}
                  isUpdating={preview.updating}
                  rowIds={preview.settled?.rowIds}
                />
              ) : null}
            </>
          )}
          <Button
            size="lg"
            variant={verdict.kind === 'claim' ? 'signal' : 'outline'}
            className="mt-5 w-full"
            onClick={startClaim}
          >
            Start a claim
            <ArrowRight aria-hidden="true" />
          </Button>
        </aside>
      </div>
    </div>
  )
}
