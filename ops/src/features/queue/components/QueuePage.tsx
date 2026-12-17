import { useEffect, useRef } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router'
import { parseApiDate } from '@claimdesk/shared/format'

import { PageMessage } from '@/shared/components/PageMessage'
import { cn } from '@/shared/lib/utils'
import { Skeleton } from '@/shared/ui/skeleton'
import { useDebouncedValue } from '@/shared/hooks/use-debounced-value'

import { fetchQueue } from '../api'
import { VIEW_LABELS, VIEWS } from '../types'
import { useQueueQuery } from '../use-queue-query'
import { useQueueKeys } from '../use-queue-keys'
import { QueueFilters } from './QueueFilters'
import { QueuePreview } from './QueuePreview'
import { QueueTickets } from './QueueTickets'
import { RollingCount } from './RollingCount'

const SEARCH_DELAY_MS = 250
const REFRESH_MS = 30_000

/** The work queue: saved views across the top, filters, then the claims. */
export function QueuePage() {
  const { query, setQuery } = useQueueQuery()
  const settled = useDebouncedValue(query, SEARCH_DELAY_MS)
  const queue = useQuery({
    queryKey: ['queue', settled],
    queryFn: () => fetchQueue(settled),
    placeholderData: keepPreviousData,
    refetchInterval: REFRESH_MS,
  })
  // The selection belongs to one result set; a new query starts again at the top.
  const [params, setParams] = useSearchParams()
  const returnTo = params.size ? `/?${params}` : '/'
  const search = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const rows = queue.data?.claims ?? []
  // Fetch the claim page's code ahead of time, so opening a ticket morphs at once.
  useEffect(() => {
    void import('@/features/claim/components/ClaimDetailPage')
  }, [])

  const selected = Math.max(
    0,
    rows.findIndex((row) => row.claim_id === params.get('ticket')),
  )
  const setSelected = (index: number) => {
    const row = rows[index]
    if (!row) return
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        next.set('ticket', row.claim_id)
        return next
      },
      { replace: true, preventScrollReset: true },
    )
  }
  useQueueKeys({
    count: rows.length,
    onMove: (delta) =>
      setSelected(Math.min(Math.max(selected + delta, 0), Math.max(rows.length - 1, 0))),
    onOpen: () =>
      rows[selected] &&
      navigate(`/claims/${rows[selected].claim_id}`, { state: { returnTo }, viewTransition: true }),
    onSearch: () => search.current?.focus(),
  })

  const now = queue.data ? parseApiDate(queue.data.generated_at) : undefined
  return (
    <div className="px-6 py-6">
      <div className="flex items-baseline justify-between gap-4">
        <h1 className="text-headline font-black">Claims queue</h1>
        <p className="text-graphite hidden text-xs sm:block">
          <kbd className="border-ink border px-1">/</kbd> search ·{' '}
          <kbd className="border-ink border px-1">j</kbd>{' '}
          <kbd className="border-ink border px-1">k</kbd> move ·{' '}
          <kbd className="border-ink border px-1">Enter</kbd> open
        </p>
      </div>
      <nav aria-label="Saved views" className="border-ink mt-4 flex flex-wrap gap-0 border-b-2">
        {VIEWS.map((view) => {
          const active = view === query.view
          const count = queue.data?.counts[view]
          return (
            <button
              key={view}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => setQuery({ view })}
              className={cn(
                '-mb-0.5 flex items-center gap-2 border-b-4 px-3 py-2 text-sm font-bold transition-colors duration-150',
                active ? 'border-ink' : 'text-graphite hover:text-ink border-transparent',
              )}
            >
              {VIEW_LABELS[view]}
              {count !== undefined ? (
                <span
                  className={cn(
                    'tabular min-w-6 px-1 text-xs',
                    view === 'needs_action' && count > 0
                      ? 'bg-marker text-ink'
                      : view === 'sla_risk' && count > 0
                        ? 'bg-alarm text-paper'
                        : 'bg-paper-2',
                  )}
                >
                  <RollingCount value={count} />
                </span>
              ) : null}
            </button>
          )
        })}
      </nav>
      <div className="mt-4">
        <QueueFilters query={query} onChange={setQuery} searchRef={search} />
      </div>
      <div className="mt-4" aria-busy={queue.isFetching}>
        {queue.isPending ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-12" />
            ))}
          </div>
        ) : queue.isError ? (
          <PageMessage
            title="The queue didn't load"
            detail={queue.error.message}
            actionLabel="Try again"
            onAction={() => void queue.refetch()}
          />
        ) : rows.length === 0 ? (
          <div className="border-ink border-2 border-dashed p-6">
            <p className="font-bold">
              Nothing in “{VIEW_LABELS[query.view]}”{query.q ? ` matching “${query.q}”` : ''}.
            </p>
            <p className="text-graphite mt-1 text-sm">
              {query.view === 'needs_action'
                ? 'Every claim that needs a person has one. Check SLA risk or All claims.'
                : 'Try another view or clear the filters.'}
            </p>
          </div>
        ) : (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_18rem]">
            <QueueTickets
              rows={rows}
              selectedIndex={selected}
              onSelect={setSelected}
              now={now}
              returnTo={returnTo}
              resultKey={JSON.stringify(settled)}
            />
            <QueuePreview row={rows[selected]} returnTo={returnTo} />
          </div>
        )}
      </div>
    </div>
  )
}
