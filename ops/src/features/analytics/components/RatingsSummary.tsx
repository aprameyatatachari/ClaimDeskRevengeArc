import { Link } from 'react-router'

import type { Analytics } from '../types'
import { BarList } from './BarList'

/** Customer ratings: the average, how they spread, and the latest low ones to follow up. */
export function RatingsSummary({ satisfaction }: { satisfaction: Analytics['satisfaction'] }) {
  const { average_score: average, by_score: byScore, latest_low: latestLow } = satisfaction
  if (average === null) return <p className="text-graphite text-sm">No ratings yet.</p>
  const scores = Object.entries(byScore).sort(([a], [b]) => Number(b) - Number(a))
  return (
    <>
      <p className="mb-3">
        <span className="tabular text-2xl font-semibold">{average.toFixed(1)}</span>{' '}
        <span className="text-graphite text-sm">of 5 on average</span>
      </p>
      <BarList
        label="Claims by rating"
        items={scores.map(([score, value]) => ({ label: `${score} of 5`, value }))}
      />
      {latestLow.length > 0 ? (
        <>
          <h3 className="mt-5 text-sm font-semibold">Latest low ratings</h3>
          <ul className="divide-hairline mt-1 divide-y text-sm">
            {latestLow.map(({ claim_id: claimId, score, comment }) => (
              <li key={claimId} className="py-2">
                <Link to={`/claims/${claimId}`} className="text-link tabular">
                  {claimId}
                </Link>{' '}
                · {score} of 5
                {comment ? <p className="text-graphite break-words">“{comment}”</p> : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </>
  )
}
