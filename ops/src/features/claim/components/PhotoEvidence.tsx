import { formatDate, formatDateTime } from '@claimdesk/shared/format'

import type { OpsPhoto } from '../types'

function dateNote({ taken_at, date_check }: OpsPhoto): string {
  if (taken_at === null) return 'No date in the file'
  const taken = formatDateTime(taken_at)
  if (date_check === 'before_incident') return `Before the incident · ${taken}`
  if (date_check === 'after_upload') return `Camera clock is wrong · says ${taken}`
  return `Taken ${taken}`
}

/** The customer's photos, each with the date its camera recorded. A hint to look closer, no more. */
export function PhotoEvidence({
  photos,
  incidentDate,
}: {
  photos: OpsPhoto[]
  incidentDate: string
}) {
  const early = photos.filter((photo) => photo.date_check === 'before_incident').length
  return (
    <>
      {early > 0 ? (
        <p className="bg-alarm-soft text-alarm mt-3 rounded-md p-2.5 text-sm">
          {early} {early === 1 ? 'photo was' : 'photos were'} taken before the incident on{' '}
          {formatDate(incidentDate)}, by the camera’s own clock. Compare the damage before deciding.
        </p>
      ) : null}
      <ul aria-label="Photos" className="photo-evidence">
        {photos.map((photo) => (
          <li key={photo.photo_id}>
            <a href={photo.url} target="_blank" rel="noreferrer">
              <img src={photo.url} alt={photo.filename} loading="lazy" />
            </a>
            <p className="photo-date" data-check={photo.date_check}>
              {dateNote(photo)}
            </p>
          </li>
        ))}
      </ul>
    </>
  )
}
