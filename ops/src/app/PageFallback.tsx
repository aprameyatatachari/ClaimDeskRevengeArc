import { Skeleton } from '@/shared/ui/skeleton'

/** The placeholder shown while a page's code loads. */
export function PageFallback() {
  return (
    <div className="space-y-3 px-6 py-6" aria-busy="true">
      <Skeleton className="h-8 w-60" />
      <Skeleton className="h-64" />
    </div>
  )
}
