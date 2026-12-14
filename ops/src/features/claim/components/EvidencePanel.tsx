import { documentLabel, formatDate, formatDateTime } from '@claimdesk/shared/format'

import { cn } from '@/shared/lib/utils'

import type { OpsClaim } from '../types'

function Declaration({ label, value, bad }: { label: string; value: string; bad: boolean }) {
  return (
    <div className="flex justify-between gap-3 py-1">
      <dt>{label}</dt>
      <dd className={cn('font-bold', bad && 'bg-alarm text-paper px-1')}>{value}</dd>
    </div>
  )
}

/** What the customer told us and sent: declarations, documents, photos and their own words. */
export function EvidencePanel({ claim }: { claim: OpsClaim }) {
  const d = claim.declarations
  return (
    <section aria-labelledby="evidence-title" className="border-ink border-2">
      <h2
        id="evidence-title"
        className="border-ink bg-paper-2 border-b-2 px-4 py-2 text-sm font-black"
      >
        Evidence
      </h2>
      <div className="grid gap-6 p-4 md:grid-cols-2">
        <div>
          <h3 className="text-graphite text-xs font-bold tracking-[0.06em] uppercase">Incident</h3>
          <p className="mt-1 text-sm">
            Happened {formatDate(claim.incident_date)}, reported {formatDateTime(claim.reported_at)}{' '}
            via {claim.source}.
          </p>
          {claim.description ? (
            <blockquote className="border-ink mt-2 border-l-2 pl-3 text-sm">
              {claim.description}
            </blockquote>
          ) : null}
          <dl className="divide-hairline mt-3 divide-y text-sm">
            <Declaration
              label="Cause"
              value={d.cause}
              bad={['mechanical_breakdown', 'electrical_breakdown', 'wear_and_tear'].includes(
                d.cause,
              )}
            />
            <Declaration
              label="Valid licence"
              value={d.driver_had_valid_licence ? 'Yes' : 'No'}
              bad={!d.driver_had_valid_licence}
            />
            <Declaration
              label="Alcohol"
              value={d.alcohol_involved ? 'Yes' : 'No'}
              bad={d.alcohol_involved}
            />
            <Declaration
              label="Commercial use"
              value={d.commercial_use ? 'Yes' : 'No'}
              bad={d.commercial_use}
            />
          </dl>
        </div>
        <div>
          <h3 className="text-graphite text-xs font-bold tracking-[0.06em] uppercase">Documents</h3>
          <ul className="mt-1 space-y-1 text-sm">
            {claim.documents.required.map((doc) => {
              const missing = claim.documents.missing.includes(doc)
              return (
                <li key={doc} className="flex justify-between gap-3">
                  <span>{documentLabel(doc)}</span>
                  <span
                    className={missing ? 'bg-marker px-1 font-bold' : 'text-mint-ink font-bold'}
                  >
                    {missing ? 'Missing' : 'In'}
                  </span>
                </li>
              )
            })}
          </ul>
          {claim.reminders_sent > 0 ? (
            <p className="text-graphite mt-2 text-xs">
              {claim.reminders_sent} reminder{claim.reminders_sent === 1 ? '' : 's'} sent, last{' '}
              {formatDateTime(claim.last_reminder_at)}
            </p>
          ) : null}
          {claim.photos.length > 0 ? (
            <ul aria-label="Photos" className="mt-3 grid grid-cols-4 gap-1.5">
              {claim.photos.map((photo) => (
                <li key={photo.photo_id} className="border-ink aspect-square border">
                  <a href={photo.url} target="_blank" rel="noreferrer">
                    <img
                      src={photo.url}
                      alt={photo.filename}
                      loading="lazy"
                      className="size-full object-cover"
                    />
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-graphite mt-3 text-xs">No photos uploaded.</p>
          )}
        </div>
      </div>
    </section>
  )
}
