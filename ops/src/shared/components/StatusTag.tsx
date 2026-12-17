import type { CSSProperties } from 'react'
import type { ClaimStatus } from '@claimdesk/shared/api-types'

import { cn } from '@/shared/lib/utils'

/** Yellow: ops must act. Blue: waiting on someone else. Ink: decided. Outline: closed. */
const TONE: Record<ClaimStatus, string> = {
  MANUAL_REVIEW: 'bg-marker',
  SENIOR_REVIEW: 'bg-marker',
  REJECT_RECOMMENDED: 'bg-marker',
  DOCS_PENDING: 'bg-sky',
  AWAITING_GARAGE_QUOTE: 'bg-sky',
  CUSTOMER_CONFIRMATION_PENDING: 'bg-sky',
  FAST_TRACK_APPROVED: 'bg-ink text-paper',
  APPROVED: 'bg-ink text-paper',
  SETTLED: 'bg-mint text-mint-ink',
  REJECTED: 'border border-alarm text-alarm',
  AUTO_CLOSED: 'border border-ink',
  WITHDRAWN: 'border border-ink',
}

type Props = { status: ClaimStatus; className?: string; style?: CSSProperties }

/** The status by its exact rules name, so ops and the rulebook always match. */
export function StatusTag({ status, className, style }: Props) {
  return (
    <span
      style={style}
      className={cn(
        'inline-block px-1.5 py-0.5 text-[0.6875rem] font-bold tracking-[0.02em] whitespace-nowrap',
        TONE[status],
        className,
      )}
    >
      {status}
    </span>
  )
}
