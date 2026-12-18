import { formatDateTime } from '@claimdesk/shared/format'

import type { TimelineEntry } from '../types'

/** Everything that has happened to the claim, newest first, in plain words. */
export function ClaimTimeline({ entries }: { entries: TimelineEntry[] }) {
  const newestFirst = [...entries].reverse()
  return (
    <section aria-labelledby="timeline-title" className="claim-timeline">
      <h2 id="timeline-title" className="desk-h3">
        What’s happened so far
      </h2>
      <ol className="timeline">
        {newestFirst.map((entry, index) => (
          <li key={`${entry.at}-${index}`} data-latest={index === 0 || undefined}>
            <time dateTime={entry.at}>{formatDateTime(entry.at)}</time>
            <p>{entry.message}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
