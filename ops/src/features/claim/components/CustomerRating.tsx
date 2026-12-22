import { formatDateTime } from '@claimdesk/shared/format'

import type { Rating } from '../types'

/** What the customer said about how the claim was handled. */
export function CustomerRating({ rating }: { rating: Rating }) {
  return (
    <div className="border-hairline mt-3 border-t pt-3">
      <p>
        <span className="font-semibold">Rated {rating.score} of 5</span>{' '}
        <span className="text-graphite text-xs">{formatDateTime(rating.rated_at)}</span>
      </p>
      {rating.comment ? <p className="mt-1 break-words">“{rating.comment}”</p> : null}
    </div>
  )
}
