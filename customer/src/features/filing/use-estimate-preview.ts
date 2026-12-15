import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { useDebouncedValue } from '@/shared/hooks/use-debounced-value'

import { previewEstimate } from './api'
import { customerEstimate, priceableLines, type ClaimDraft, type RepairOptions } from './draft'

const PREVIEW_DELAY_MS = 350

/** The live payout preview for the draft, recalculated a moment after the customer stops typing. */
export function useEstimatePreview(draft: ClaimDraft, repair: RepairOptions = {}) {
  const body = useDebouncedValue(
    {
      claim_type: draft.claimType,
      incident_date: draft.incidentDate,
      estimate: priceableLines(customerEstimate(draft, repair)),
    },
    PREVIEW_DELAY_MS,
  )
  return useQuery({
    queryKey: ['estimate-preview', body],
    queryFn: () =>
      previewEstimate({ ...body, claim_type: body.claim_type!, incident_date: body.incident_date }),
    enabled: Boolean(body.claim_type && body.incident_date),
    placeholderData: keepPreviousData,
  })
}
