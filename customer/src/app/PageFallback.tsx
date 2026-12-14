import { Skeleton } from '@/shared/ui/skeleton'

/** The placeholder shown while a page's code or session loads. */
export function PageFallback() {
  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-8" aria-busy="true">
      <Skeleton className="h-12 w-72" />
      <Skeleton className="h-48" />
    </div>
  )
}
