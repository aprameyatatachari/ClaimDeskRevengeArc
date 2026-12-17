import { formatDateTime } from '@claimdesk/shared/format'
import { Lock } from 'lucide-react'

import type { HistoryEvent } from '../types'

/** The most recent events stay open; older ones fold away until asked for. */
const SHOWN_EVENTS = 2

/** Every event on the claim, newest first, with internal notes marked as ops-only. */
export function HistoryList({ events }: { events: HistoryEvent[] }) {
  const newestFirst = [...events].reverse()
  const latest = newestFirst.slice(0, SHOWN_EVENTS)
  const earlier = newestFirst.slice(SHOWN_EVENTS)
  return (
    <section aria-labelledby="history-title" className="border-ink border-2">
      <h2
        id="history-title"
        className="border-ink bg-paper-2 border-b-2 px-4 py-2 text-sm font-black"
      >
        History
      </h2>
      <ol className="divide-hairline divide-y text-sm">
        {latest.map((event) => (
          <HistoryEntry key={event.event_id} event={event} />
        ))}
      </ol>
      {earlier.length > 0 ? (
        <details className="border-hairline border-t">
          <summary className="text-graphite cursor-pointer px-4 py-2 text-xs font-bold underline-offset-4 hover:underline">
            {earlier.length} earlier event{earlier.length === 1 ? '' : 's'}
          </summary>
          <ol className="divide-hairline divide-y text-sm">
            {earlier.map((event) => (
              <HistoryEntry key={event.event_id} event={event} />
            ))}
          </ol>
        </details>
      ) : null}
    </section>
  )
}

function HistoryEntry({ event }: { event: HistoryEvent }) {
  return (
    <li className="grid grid-cols-[8.5rem_1fr] gap-3 px-4 py-2">
      <div className="text-graphite text-xs">
        <time dateTime={event.at}>{formatDateTime(event.at)}</time>
        <div className="font-semibold">{event.actor}</div>
      </div>
      <div>
        <p className="font-bold">
          {event.event_type}
          {event.to_status ? (
            <span className="text-graphite font-normal">
              {' '}
              {event.from_status ?? '∅'} → {event.to_status}
            </span>
          ) : null}
        </p>
        {event.public_message ? (
          <p className="text-graphite text-xs">Customer told: {event.public_message}</p>
        ) : null}
        {event.internal_note ? (
          <p className="bg-paper-2 mt-1 flex gap-1.5 px-2 py-1 text-xs">
            <Lock aria-label="Internal" className="mt-0.5 size-3 shrink-0" />
            {event.internal_note}
          </p>
        ) : null}
      </div>
    </li>
  )
}
