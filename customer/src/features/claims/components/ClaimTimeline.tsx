import { formatDateTime } from '@claimdesk/shared/format'

import type { TimelineEntry } from '../types'

/** Everything that has happened to the claim, newest first, in plain words. */
export function ClaimTimeline({ entries }: { entries: TimelineEntry[] }) {
  const newestFirst = [...entries].reverse()
  return (
    <section aria-labelledby="timeline-title">
      <h2 id="timeline-title" className="text-lg font-black">
        What's happened so far
      </h2>
      <ol className="border-ink mt-3 border-l-2">
        {newestFirst.map((entry, index) => (
          <li key={`${entry.at}-${index}`} className="relative pb-5 pl-5 last:pb-0">
            <span
              aria-hidden="true"
              className={
                index === 0
                  ? 'bg-marker ring-ink absolute top-1.5 -left-[7px] size-3 ring-2'
                  : 'bg-ink absolute top-1.5 -left-[5px] size-2'
              }
            />
            <p className="text-graphite text-xs font-bold">
              <time dateTime={entry.at}>{formatDateTime(entry.at)}</time>
            </p>
            <p className="mt-0.5 max-w-[60ch]">{entry.message}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
