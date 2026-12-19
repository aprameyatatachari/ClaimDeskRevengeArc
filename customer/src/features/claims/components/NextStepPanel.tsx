import { formatDateTime, formatRelative } from '@claimdesk/shared/format'
import { Clock } from 'lucide-react'

import type { ClaimDetail } from '../types'
import { OWNER_LABEL } from '../next-action-owner'
import { DecisionEtaNote } from './DecisionEtaNote'

/** The one thing to know about this claim right now: who moves next, and by when. */
export function NextStepPanel({ claim }: { claim: ClaimDetail }) {
  const action = claim.next_action
  const yours = action.owner === 'customer'
  return (
    <section aria-labelledby="next-title" className="next-step" data-owner={action.owner}>
      <p className="next-step-owner">
        <span>Next move</span>
        <strong>{OWNER_LABEL[action.owner]}</strong>
      </p>
      <h2 id="next-title" tabIndex={-1} className="next-step-title">
        {action.title}
      </h2>
      <p className="next-step-detail">{action.detail}</p>
      {claim.decision_eta ? (
        <DecisionEtaNote eta={claim.decision_eta} />
      ) : action.due_at ? (
        <p className="next-step-due">
          <Clock aria-hidden="true" />
          {yours ? 'Please do this by' : 'Expected by'} {formatDateTime(action.due_at)} (
          {formatRelative(action.due_at)})
        </p>
      ) : null}
    </section>
  )
}
