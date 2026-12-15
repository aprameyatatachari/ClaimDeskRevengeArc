import { Route } from 'lucide-react'
import { cn } from '@/shared/lib/utils'

/** ClaimDesk's ticket mark and name. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('desk-wordmark', className)}>
      <Route aria-hidden="true" />
      ClaimDesk
    </span>
  )
}
