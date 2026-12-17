import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useDebouncedValue } from '@/shared/hooks/use-debounced-value'
import { previewEstimate } from './api'
import { type ClaimDraft } from './draft'

const PREVIEW_DELAY_MS = 350

/** Expose a receipt only for the current policy and exact quote, including its row identities. */
export function useEstimatePreview(draft: ClaimDraft, cashless: boolean, policyNo: string) {
  const rows =
    cashless || draft.claimType === 'theft'
      ? []
      : draft.estimate.filter((line) => line.item.trim() && line.amount_inr > 0)
  const request = {
    claim_type: draft.claimType,
    incident_date: draft.incidentDate,
    estimate: rows.map(({ item, part_type, amount_inr }) => ({ item, part_type, amount_inr })),
  }
  const signature = JSON.stringify(request)
  const settled = useDebouncedValue(signature, PREVIEW_DELAY_MS)
  const current = settled === signature
  const enabled = Boolean(request.claim_type && request.incident_date)
  const query = useQuery({
    queryKey: ['estimate-preview', policyNo, signature],
    queryFn: () => previewEstimate({ ...request, claim_type: request.claim_type! }),
    enabled: enabled && current,
  })
  type Snapshot = {
    policyNo: string
    signature: string
    values: Map<string, string>
    total: number
  }
  const [history, setHistory] = useState<{ latest?: Snapshot; previous?: Snapshot }>({})
  if (
    current &&
    query.data &&
    (history.latest?.signature !== signature || history.latest.policyNo !== policyNo)
  ) {
    const payout = query.data.payout
    setHistory({
      previous: history.latest,
      latest: {
        policyNo,
        signature,
        total: payout.payout_inr,
        values: new Map(
          rows.map((row, index) => [
            row.rowId ?? String(index),
            JSON.stringify(payout.lines[index]),
          ]),
        ),
      },
    })
  }
  const last = history.previous
  return {
    previousQuote: last?.policyNo === policyNo ? last : null,
    ...query,
    data: current ? query.data : undefined,
    updating: enabled && (!current || query.isLoading),
    rows,
  }
}
