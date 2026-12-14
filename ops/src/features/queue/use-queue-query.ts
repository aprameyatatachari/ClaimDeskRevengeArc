import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'

import { DEFAULT_QUERY, VIEWS, type QueueQuery, type QueueView, type SortKey } from './types'

const SORT_KEYS: SortKey[] = [
  'reported_at',
  'status_updated_at',
  'estimated_payable_inr',
  'incident_date',
]

/** The queue's view, filters and sort, kept in the URL so a view can be bookmarked or shared. */
export function useQueueQuery() {
  const [params, setParams] = useSearchParams()

  const query = useMemo<QueueQuery>(() => {
    const view = params.get('view') as QueueView | null
    const sort = params.get('sort') as SortKey | null
    const network = params.get('network')
    return {
      view: view && VIEWS.includes(view) ? view : DEFAULT_QUERY.view,
      q: params.get('q') ?? '',
      status: params.get('status') ?? '',
      claimType: params.get('claim_type') ?? '',
      flag: params.get('flag') ?? '',
      network: network === 'true' || network === 'false' ? network : '',
      sort: sort && SORT_KEYS.includes(sort) ? sort : DEFAULT_QUERY.sort,
      order: params.get('order') === 'desc' ? 'desc' : 'asc',
    }
  }, [params])

  const setQuery = useCallback(
    (changes: Partial<QueueQuery>) => {
      const next = { ...query, ...changes }
      const entries: [string, string][] = [
        ['view', next.view],
        ['q', next.q],
        ['status', next.status],
        ['claim_type', next.claimType],
        ['flag', next.flag],
        ['network', next.network],
        ['sort', next.sort],
        ['order', next.order],
      ]
      setParams(new URLSearchParams(entries.filter(([, value]) => value !== '')), { replace: true })
    },
    [query, setParams],
  )

  return { query, setQuery }
}
