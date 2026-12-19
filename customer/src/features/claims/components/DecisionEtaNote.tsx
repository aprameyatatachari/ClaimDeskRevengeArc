import { formatDateTime } from '@claimdesk/shared/format'
import { Clock } from 'lucide-react'

import type { DecisionEta } from '../types'

/** What the estimate rests on. The 48-hour promise is already in the text above this note. */
function basisText(eta: DecisionEta): string | null {
  if (eta.is_overdue)
    return 'It’s taking longer than most. You don’t need to do anything, and we’ll message you as soon as it’s decided.'
  if (eta.basis === 'promise') return null
  return `Based on our last ${eta.sample_size} reviews. 8 in 10 would be decided by ${formatDateTime(eta.latest_at)}.`
}

/** When to expect a decision, and what that estimate rests on. */
export function DecisionEtaNote({ eta }: { eta: DecisionEta }) {
  const lead = eta.basis === 'promise' ? 'Decision expected by' : 'Decision likely around'
  const basis = basisText(eta)
  return (
    <>
      <p className="next-step-due">
        <Clock aria-hidden="true" />
        {eta.is_overdue
          ? 'We’re still working on your decision'
          : `${lead} ${formatDateTime(eta.expected_at)}`}
      </p>
      {basis ? <p className="next-step-eta-basis">{basis}</p> : null}
    </>
  )
}
