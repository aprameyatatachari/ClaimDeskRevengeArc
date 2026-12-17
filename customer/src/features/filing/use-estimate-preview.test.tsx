import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'

import { makePayout } from '@/test/factories'

import { previewEstimate, type EstimatePreview } from './api'
import { EMPTY_DRAFT, type ClaimDraft } from './draft'
import { useEstimatePreview } from './use-estimate-preview'

vi.mock('./api', () => ({ previewEstimate: vi.fn() }))

const POLICY_NO = 'POL-1'

function draftWithBumper(amountInr: number): ClaimDraft {
  return {
    ...EMPTY_DRAFT,
    claimType: 'accident',
    incidentDate: '2026-11-02',
    estimate: [
      { rowId: 'bumper', item: 'Rear bumper', part_type: 'plastic', amount_inr: amountInr },
    ],
  }
}

function previewPaying(payoutInr: number): EstimatePreview {
  return {
    payout: makePayout({ payout_inr: payoutInr }),
    payout_pending: false,
    ncb_at_stake_inr: 0,
    ncb_advisory: false,
    policy_active: true,
  }
}

/** A reply the test answers by hand, to control the order replies arrive in. */
function deferredReply() {
  let answer: (preview: EstimatePreview) => void = () => {}
  const promise = new Promise<EstimatePreview>((resolve) => {
    answer = resolve
  })
  return { promise, answer }
}

function renderPreview(initial: ClaimDraft) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return renderHook(({ draft }) => useEstimatePreview(draft, false, POLICY_NO), {
    wrapper,
    initialProps: { draft: initial },
  })
}

describe('useEstimatePreview', () => {
  it('keeps the latest payout when an older reply arrives after it', async () => {
    const first = deferredReply()
    const second = deferredReply()
    vi.mocked(previewEstimate)
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise)
    const view = renderPreview(draftWithBumper(4000))
    await waitFor(() => expect(previewEstimate).toHaveBeenCalledTimes(1))

    view.rerender({ draft: draftWithBumper(9000) })
    await waitFor(() => expect(previewEstimate).toHaveBeenCalledTimes(2))
    await act(async () => second.answer(previewPaying(8000)))
    await act(async () => first.answer(previewPaying(3000)))

    expect(view.result.current.data?.payout.payout_inr).toBe(8000)
    expect(view.result.current.settled?.preview.payout.payout_inr).toBe(8000)
  })

  it('keeps the last figures readable while a changed draft is being priced', async () => {
    vi.mocked(previewEstimate)
      .mockResolvedValueOnce(previewPaying(3000))
      .mockReturnValueOnce(deferredReply().promise)
    const view = renderPreview(draftWithBumper(4000))
    await waitFor(() => expect(view.result.current.data?.payout.payout_inr).toBe(3000))

    view.rerender({ draft: draftWithBumper(9000) })

    expect(view.result.current.data).toBeUndefined()
    expect(view.result.current.updating).toBe(true)
    expect(view.result.current.settled?.preview.payout.payout_inr).toBe(3000)
  })
})
