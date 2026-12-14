import { useQuery } from '@tanstack/react-query'

import { OutboxList } from '@/shared/components/OutboxList'
import { PageMessage } from '@/shared/components/PageMessage'
import { Skeleton } from '@/shared/ui/skeleton'

import { fetchOutbox, OUTBOX_LIMIT } from '../api'

/** Every message the system has sent, across all claims. Stands in for SMS and email. */
export function OutboxPage() {
  const outbox = useQuery({ queryKey: ['outbox'], queryFn: fetchOutbox, refetchInterval: 30_000 })
  return (
    <div className="max-w-4xl px-6 py-6">
      <h1 className="text-2xl font-black tracking-tight">Outbox</h1>
      <p className="text-graphite mt-1 text-sm">
        The latest {OUTBOX_LIMIT} messages to customers and the ops lead. Nothing is really sent in
        this demo.
      </p>
      <div className="border-ink mt-4 border-2">
        {outbox.isPending ? (
          <Skeleton className="m-4 h-40" />
        ) : outbox.isError ? (
          <PageMessage
            title="The outbox didn't load"
            detail={outbox.error.message}
            actionLabel="Try again"
            onAction={() => void outbox.refetch()}
          />
        ) : (
          <OutboxList messages={outbox.data} showClaim />
        )}
      </div>
    </div>
  )
}
