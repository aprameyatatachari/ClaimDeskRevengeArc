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
  it('turns an approval into a tagged escalation for someone who cannot decide', () => {
    const form = formFromRecommendation(makeRecommendation(), false)

    expect(form).toMatchObject({
      status: 'SENIOR_REVIEW',
      escalationTag: 'READY_TO_APPROVE',
      approvedAmount: '',
      publicMessage: '',
    })
    expect(form.internalNote).toContain('The copilot suggests approving ₹21,600.')
  })

  it('turns a rejection into a tagged escalation for someone who cannot decide', () => {
    const form = formFromRecommendation(
      makeRecommendation({ decision: 'REJECT', status: 'REJECTED', approved_amount_inr: null }),
      false,
    )

    expect(form.status).toBe('SENIOR_REVIEW')
    expect(form.escalationTag).toBe('RECOMMEND_REJECTION')
  })

  it('leaves a document request as it is for ops', () => {
    const form = formFromRecommendation(
      makeRecommendation({ decision: 'REQUEST_DOCUMENTS', status: 'DOCS_PENDING' }),
      false,
    )

    expect(form.status).toBe('DOCS_PENDING')
  })

  it('fills the status, amount and message from an approval', () => {
    const form = formFromRecommendation(makeRecommendation(), true)

    expect(form).toMatchObject({
      status: 'APPROVED',
      approvedAmount: '21600',
      publicMessage: 'Your claim is approved.',
    })
  })

  it('notes the clauses when the copilot wrote no internal note', () => {
    expect(formFromRecommendation(makeRecommendation(), true).internalNote).toBe(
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
      true,
    )

    expect(form.requestedDocuments).toEqual(['FIR'])
    expect(form.approvedAmount).toBe('')
  })
})

describe('outcomeOfSave', () => {
  const draft = formFromRecommendation(makeRecommendation(), true)

  it('is applied when the reviewer saved the draft as it was', () => {
    expect(outcomeOfSave(draft, { ...draft, publicMessage: `${draft.publicMessage} ` })).toBe(
      'applied',
    )
  })

  it('is edited when the reviewer changed the amount', () => {
    expect(outcomeOfSave(draft, { ...draft, approvedAmount: '20000' })).toBe('edited')
  })
})
