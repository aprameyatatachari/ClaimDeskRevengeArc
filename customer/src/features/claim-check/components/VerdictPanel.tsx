import { formatInr } from '@claimdesk/shared/format'

import { Term } from '@/shared/components/Term'

import type { Verdict } from '../verdict'

const PLAIN_VERDICTS: Record<
  Exclude<Verdict['kind'], 'claim' | 'skip'>,
  { title: string; detail: string }
> = {
  unknown: {
    title: 'Add what the repair costs',
    detail: 'A rough figure is fine. The answer appears here as you type.',
  },
  'not-covered': {
    title: 'Your policy wasn’t in force that day',
    detail: 'A claim for that date won’t be payable. Check the date is right.',
  },
  'nothing-paid': {
    title: 'A claim would pay nothing',
    detail:
      'After depreciation and the ₹1,000 deductible there’s nothing left to pay. Paying for this repair yourself keeps your bonus.',
  },
}

/** The answer in words, with the two amounts it rests on side by side. */
export function VerdictPanel({ verdict }: { verdict: Verdict }) {
  if (verdict.kind !== 'claim' && verdict.kind !== 'skip') {
    const { title, detail } = PLAIN_VERDICTS[verdict.kind]
    return (
      <div className="task-panel">
        <h2 className="task-title">{title}</h2>
        <p className="mt-2 text-sm leading-relaxed">{detail}</p>
      </div>
    )
  }
  const shouldClaim = verdict.kind === 'claim'
  return (
    <div className="task-panel">
      <h2 className="task-title">
        {shouldClaim ? 'Claiming leaves you better off' : 'Paying yourself looks better'}
      </h2>
      <dl className="ncb-compare">
        <div>
          <dt>A claim pays</dt>
          <dd className="tabular">{formatInr(verdict.payoutInr)}</dd>
        </div>
        <div>
          <dt>
            <Term term="NCB">Bonus</Term> you’d lose
          </dt>
          <dd className="tabular">{formatInr(verdict.bonusLostInr)}</dd>
        </div>
      </dl>
      <p className="mt-4 text-sm leading-relaxed">
        {verdict.differenceInr === 0 ? (
          'A claim would pay exactly what you’d lose at renewal, so there’s nothing to gain.'
        ) : (
          <>
            You’d be about <strong className="tabular">{formatInr(verdict.differenceInr)}</strong>{' '}
            better off {shouldClaim ? 'claiming' : 'paying for this repair yourself'}, counting your
            next renewal only.
          </>
        )}
      </p>
    </div>
  )
}
