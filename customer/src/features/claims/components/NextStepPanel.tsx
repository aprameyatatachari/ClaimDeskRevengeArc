import { formatDateTime, formatRelative } from '@claimdesk/shared/format'
import { Clock } from 'lucide-react'

import { cn } from '@/shared/lib/utils'

import type { ClaimDetail } from '../types'

const OWNER_LABEL = {
  customer: 'Your turn',
  ops: 'Our turn',
  garage: "Garage's turn",
  none: 'All done',
}

/** The one thing to know about this claim right now: who moves next, and by when. */
export function NextStepPanel({ claim }: { claim: ClaimDetail }) {
  const action = claim.next_action
  const yours = action.owner === 'customer'
  return (
    <section
      aria-labelledby="next-title"
      className={cn(
        'p-5 md:p-6',
        yours ? 'bg-marker' : action.owner === 'none' ? 'border-ink border-2' : 'bg-sky',
      )}
    >
      <p className="text-xs font-extrabold tracking-[0.08em] uppercase">
        {OWNER_LABEL[action.owner]}
      </p>
      <h2
        id="next-title"
        tabIndex={-1}
        className="mt-1 text-2xl font-black tracking-tight md:text-3xl"
      >
        {action.title}
      </h2>
      <p className="mt-2 max-w-[60ch]">{action.detail}</p>
      {action.due_at ? (
        <p className="mt-3 inline-flex items-center gap-2 text-sm font-bold">
          <Clock aria-hidden="true" className="size-4" />
          {yours ? 'Please do this by' : 'Expected by'} {formatDateTime(action.due_at)} (
          {formatRelative(action.due_at)})
        </p>
      ) : null}
    </section>
  )
}
