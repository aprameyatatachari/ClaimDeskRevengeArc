import type { Recommendation } from '@/features/copilot'

import { formFromRecommendation, outcomeOfSave } from './copilot-draft'

function makeRecommendation(overrides: Partial<Recommendation> = {}): Recommendation {
  return {
    decision: 'APPROVE',
    status: 'APPROVED',
    approved_amount_inr: 21600,
    requested_documents: [],
    reasons: ['Late intimation is explained by the hospital stay.'],
    clause_refs: ['B2', 'R5'],
    customer_message: 'Your claim is approved.',
    internal_note: '',
    ...overrides,
  }
}

describe('formFromRecommendation', () => {
  it('fills the status, amount and message from an approval', () => {
    const form = formFromRecommendation(makeRecommendation())

    expect(form).toMatchObject({
      status: 'APPROVED',
      approvedAmount: '21600',
      publicMessage: 'Your claim is approved.',
    })
  })

  it('notes the clauses when the copilot wrote no internal note', () => {
    expect(formFromRecommendation(makeRecommendation()).internalNote).toBe(
      "Following the copilot's recommendation (B2, R5).",
    )
  })

  it('carries requested documents and leaves the amount empty', () => {
    const form = formFromRecommendation(
      makeRecommendation({
        decision: 'REQUEST_DOCUMENTS',
        status: 'DOCS_PENDING',
        approved_amount_inr: null,
        requested_documents: ['FIR'],
      }),
    )

    expect(form.requestedDocuments).toEqual(['FIR'])
    expect(form.approvedAmount).toBe('')
  })
})

describe('outcomeOfSave', () => {
  const draft = formFromRecommendation(makeRecommendation())

  it('is applied when the reviewer saved the draft as it was', () => {
    expect(outcomeOfSave(draft, { ...draft, publicMessage: `${draft.publicMessage} ` })).toBe(
      'applied',
    )
  })

  it('is edited when the reviewer changed the amount', () => {
    expect(outcomeOfSave(draft, { ...draft, approvedAmount: '20000' })).toBe('edited')
  })
})
