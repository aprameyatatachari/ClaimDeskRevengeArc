import { documentLabel, formatDate, formatDateTime } from '@claimdesk/shared/format'

import type { OpsClaim } from '../types'

const RISKY_CAUSES = ['mechanical_breakdown', 'electrical_breakdown', 'wear_and_tear']

/** The declarations that would make a reviewer stop, as short phrases. */
function declarationProblems(claim: OpsClaim): string[] {
  const d = claim.declarations
  return [
    RISKY_CAUSES.includes(d.cause) ? `Cause: ${d.cause.replaceAll('_', ' ')}` : null,
    d.driver_had_valid_licence ? null : 'No valid licence',
    d.alcohol_involved ? 'Alcohol involved' : null,
    d.commercial_use ? 'Commercial use' : null,
  ].filter((problem): problem is string => problem !== null)
}

/** What the customer told us and sent: declarations, documents, photos and their own words. */
export function EvidencePanel({ claim }: { claim: OpsClaim }) {
  const problems = declarationProblems(claim)
  const missing = claim.documents.missing
  const required = claim.documents.required.length
  const received = required - missing.length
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
          {problems.length > 0 ? (
            <ul aria-label="Declaration problems" className="mt-3 flex flex-wrap gap-1.5 text-xs">
              {problems.map((problem) => (
                <li key={problem} className="bg-alarm text-paper px-1.5 py-0.5 font-bold">
                  {problem}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-graphite mt-3 text-xs">
              Declared: {claim.declarations.cause.replaceAll('_', ' ')}, valid licence, no alcohol,
              private use.
            </p>
          )}
        </div>
        <div>
          <h3 className="text-graphite text-xs font-bold tracking-[0.06em] uppercase">Documents</h3>
          {missing.length > 0 ? (
            <ul aria-label="Missing documents" className="mt-1 space-y-1 text-sm">
              {missing.map((doc) => (
                <li key={doc} className="flex justify-between gap-3">
                  <span>{documentLabel(doc)}</span>
                  <span className="bg-marker px-1 font-bold">Missing</span>
                </li>
              ))}
            </ul>
          ) : null}
          <p className="text-mint-ink mt-1 text-sm font-bold">
            {received} of {required} in
            {missing.length === 0 && required > 0 ? (
              <span className="text-graphite font-normal">
                {' '}
                · {claim.documents.required.map(documentLabel).join(', ')}
              </span>
            ) : null}
          </p>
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
