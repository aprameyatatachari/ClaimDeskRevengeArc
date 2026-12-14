import { formatInr, PART_TYPE_LABELS } from '@claimdesk/shared/format'

import type { OpsClaim } from '../types'

/** The payout maths line by line, plus the policy-year context ops needs to approve. */
export function PayoutTable({ claim }: { claim: OpsClaim }) {
  const payout = claim.decision.payout
  const policy = claim.policy
  const facts: [string, string][] = [
    ['Car age', `${payout.car_age_months} months`],
    [
      'Zero-dep',
      policy.zero_dep_addon
        ? payout.zero_dep_applied
          ? 'Applied'
          : `Exhausted (${payout.approved_claims_this_year} approved)`
        : 'No add-on',
    ],
    ['NCB at stake', `${formatInr(claim.ncb_at_stake_inr)} (${policy.ncb_percent}%)`],
    [
      'IDV used this year',
      `${formatInr(claim.idv_used_this_year_inr)} of ${formatInr(policy.idv_inr)}`,
    ],
  ]
  return (
    <section aria-labelledby="payout-title" className="border-ink border-2">
      <h2
        id="payout-title"
        className="border-ink bg-paper-2 border-b-2 px-4 py-2 text-sm font-black"
      >
        Payout {payout.method === 'theft' ? '(theft: IDV less deductible)' : ''}
      </h2>
      <dl className="bg-hairline grid grid-cols-2 gap-px sm:grid-cols-4">
        {facts.map(([label, value]) => (
          <div key={label} className="bg-paper px-4 py-2">
            <dt className="text-graphite text-xs">{label}</dt>
            <dd className="text-sm font-bold">{value}</dd>
          </div>
        ))}
      </dl>
      {payout.lines.length > 0 ? (
        <table className="border-ink w-full border-t-2 text-sm">
          <thead>
            <tr className="text-graphite text-left text-xs">
              <th className="px-4 py-1.5 font-semibold">Item</th>
              <th className="py-1.5 font-semibold">Type</th>
              <th className="py-1.5 text-right font-semibold">Estimate</th>
              <th className="py-1.5 text-right font-semibold">Dep.</th>
              <th className="px-4 py-1.5 text-right font-semibold">After dep.</th>
            </tr>
          </thead>
          <tbody className="tabular">
            {payout.lines.map((line, index) => (
              <tr key={`${line.item}-${index}`} className="border-hairline border-t">
                <td className="px-4 py-1.5 font-semibold">{line.item}</td>
                <td className="py-1.5">{PART_TYPE_LABELS[line.part_type] ?? line.part_type}</td>
                <td className="py-1.5 text-right">{formatInr(line.amount_inr)}</td>
                <td className="py-1.5 text-right">{line.depreciation_percent}%</td>
                <td className="px-4 py-1.5 text-right">{formatInr(line.after_depreciation_inr)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      <dl className="tabular border-ink space-y-0.5 border-t-2 border-dashed px-4 py-2 text-sm">
        <div className="flex justify-between">
          <dt>Gross estimate</dt>
          <dd>{formatInr(payout.gross_estimate_inr)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>After depreciation</dt>
          <dd>{formatInr(payout.after_depreciation_inr)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>Deductible</dt>
          <dd>−{formatInr(payout.deductible_inr)}</dd>
        </div>
        {payout.capped_at_idv ? (
          <div className="flex justify-between font-bold">
            <dt>Capped at IDV</dt>
            <dd>{formatInr(payout.idv_inr)}</dd>
          </div>
        ) : null}
      </dl>
      <div className="bg-ink text-paper flex items-baseline justify-between px-4 py-2">
        <span className="text-sm font-bold">Engine estimate</span>
        <span className="tabular text-2xl font-black">{formatInr(payout.payout_inr)}</span>
      </div>
      {claim.approved_amount_inr !== null ? (
        <div className="bg-mint text-mint-ink flex items-baseline justify-between px-4 py-2">
          <span className="text-sm font-bold">Approved</span>
          <span className="tabular text-xl font-black">{formatInr(claim.approved_amount_inr)}</span>
        </div>
      ) : null}
    </section>
  )
}
