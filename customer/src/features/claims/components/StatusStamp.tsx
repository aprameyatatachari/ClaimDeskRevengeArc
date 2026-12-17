import type { CSSProperties } from 'react'

import { cn } from '@/shared/lib/utils'

import type { CustomerStatusKey } from '../types'

/** Highlighter logic: yellow when the customer owes us something, blue while we work. */
const STATUS_TONE: Record<CustomerStatusKey, string> = {
  needs_documents: 'bg-marker text-ink',
  decision_needed: 'bg-marker text-ink',
  under_review: 'bg-sky text-ink',
  with_garage: 'bg-sky text-ink',
  approved: 'bg-ink text-paper',
  settled: 'bg-mint text-mint-ink',
  rejected: 'border-2 border-alarm text-alarm',
  closed: 'border-2 border-ink text-ink',
  withdrawn: 'border-2 border-ink text-ink',
}

type Props = {
  status: CustomerStatusKey
  label: string
  size?: 'sm' | 'lg'
  className?: string
  style?: CSSProperties
}

export function StatusStamp({ status, label, size = 'sm', className, style }: Props) {
  return (
    <span
      style={style}
      className={cn(
        'inline-flex items-center font-extrabold tracking-[0.04em] uppercase',
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm',
        STATUS_TONE[status],
        className,
      )}
    >
      {label}
    </span>
  )
}
