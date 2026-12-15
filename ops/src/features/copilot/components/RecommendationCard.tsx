import { documentLabel, formatInr } from '@claimdesk/shared/format'

import { StatusTag } from '@/shared/components/StatusTag'
import { Button } from '@/shared/ui/button'

import type { Recommendation, ReviewOutcome } from '../api'

type Props = {
  recommendation: Recommendation
  outcome: ReviewOutcome | null
  isBusy: boolean
  onUse: () => void
  onDismiss: () => void
}

const OUTCOME_TEXT: Record<ReviewOutcome, string> = {
  applied: 'You applied this recommendation as it was.',
  edited: 'You applied this recommendation with changes.',
  dismissed: 'You dismissed this recommendation.',
}

/** The proposal itself: the decision, why, and the message it drafted. Nothing happens until you act. */
export function RecommendationCard({ recommendation, outcome, isBusy, onUse, onDismiss }: Props) {
  const amount = recommendation.approved_amount_inr
  return (
    // Full-width bands inside the copilot panel, not a box within a box.
    <div className="border-ink -mx-4 border-y-2">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <p className="flex items-center gap-2 text-sm font-bold">
          Recommends
          <StatusTag status={recommendation.status} className="text-xs" />
        </p>
        {amount ? <p className="tabular text-2xl font-black">{formatInr(amount)}</p> : null}
      </div>

      <div className="border-ink space-y-4 border-t-2 p-4 text-sm">
        <div>
          <h4 className="font-black">Why</h4>
          <ul className="mt-1 list-outside list-disc space-y-1 pl-4">
            {recommendation.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
          {recommendation.clause_refs.length > 0 ? (
            <ul aria-label="Rule clauses" className="mt-2 flex flex-wrap gap-1.5">
              {recommendation.clause_refs.map((clause) => (
                <li key={clause} className="border-ink border-2 px-1.5 text-xs font-bold">
                  {clause}
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        {recommendation.requested_documents.length > 0 ? (
          <div>
            <h4 className="font-black">Ask the customer for</h4>
            <p className="mt-1">
              {recommendation.requested_documents.map(documentLabel).join(', ')}
            </p>
          </div>
        ) : null}

        <div>
          <h4 className="font-black">Draft to the customer</h4>
          <p className="bg-paper-2 mt-1 p-3">{recommendation.customer_message}</p>
        </div>

        {recommendation.internal_note ? (
          <div>
            <h4 className="font-black">Internal note</h4>
            <p className="text-graphite mt-1">{recommendation.internal_note}</p>
          </div>
        ) : null}
      </div>

      <div className="border-ink border-t-2 p-4">
        {outcome ? (
          <p className="text-sm font-bold">{OUTCOME_TEXT[outcome]}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button className="h-10 flex-1 font-bold" disabled={isBusy} onClick={onUse}>
              Use in the action panel
            </Button>
            <Button
              variant="outline"
              className="border-ink h-10 border-2 font-bold"
              disabled={isBusy}
              onClick={onDismiss}
            >
              Dismiss
            </Button>
          </div>
        )}
        {outcome ? null : (
          <p className="text-graphite mt-2 text-xs">
            Using it fills the action panel. Nothing changes until you press the button there.
          </p>
        )}
      </div>
    </div>
  )
}
