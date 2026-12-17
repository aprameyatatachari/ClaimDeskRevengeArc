import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'

import { useDebouncedValue } from '@/shared/hooks/use-debounced-value'

import { previewEstimate, type EstimatePreview } from './api'
import { type ClaimDraft } from './draft'

const PREVIEW_DELAY_MS = 350

/** The last estimate the server answered for exactly what the customer had typed at the time. */
export type SettledEstimate = {
  policyNo: string
  signature: string
  preview: EstimatePreview
  /** Draft row IDs in the order of the payout lines they produced. */
  rowIds: (string | undefined)[]
}

/**
 * The payout estimate for the draft as typed. `data` is only set when it matches the draft
 * exactly, so sending a claim never uses stale figures. `settled` keeps the last exact answer
 * for the same policy, so the receipt stays readable while the next one is worked out. Each
 * answer is stored under its own request, so an older reply can never replace a newer one.
 */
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
  const debounced = useDebouncedValue(signature, PREVIEW_DELAY_MS)
  const current = debounced === signature
  const enabled = Boolean(request.claim_type && request.incident_date)
  const query = useQuery({
    queryKey: ['estimate-preview', policyNo, signature],
    queryFn: () => previewEstimate({ ...request, claim_type: request.claim_type! }),
    enabled: enabled && current,
  })

  const [settled, setSettled] = useState<SettledEstimate | null>(null)
  if (
    current &&
    query.data &&
    (settled?.signature !== signature || settled.policyNo !== policyNo)
  ) {
    setSettled({ policyNo, signature, preview: query.data, rowIds: rows.map((row) => row.rowId) })
  }

  return {
    ...query,
    data: current ? query.data : undefined,
    settled: enabled && settled?.policyNo === policyNo ? settled : null,
    updating: enabled && (!current || query.isLoading),
    rows,
  }
}
