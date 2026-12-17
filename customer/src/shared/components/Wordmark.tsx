import { LensMark } from '@claimdesk/shared/desk/LensMark'
import { cn } from '@/shared/lib/utils'

/** ClaimDesk's typographic wordmark with its lens mark. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('desk-wordmark', className)}>
      <LensMark />
      ClaimDesk
    </span>
  )
}
