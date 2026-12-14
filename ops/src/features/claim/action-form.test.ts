import { describe, expect, it } from 'vitest'

import { actionProblems, EMPTY_FORM, toOpsUpdate, type ActionForm } from './action-form'

const LIMITS = { estimateInr: 20_000, idvInr: 500_000 }
const form = (changes: Partial<ActionForm>): ActionForm => ({ ...EMPTY_FORM, ...changes })

describe('actionProblems', () => {
  it('asks for something to do when the form is empty', () => {
    expect(actionProblems(EMPTY_FORM, LIMITS)).toEqual([
      'Choose a new status or write a message or note.',
    ])
  })

  it('allows a note on its own', () => {
    expect(actionProblems(form({ internalNote: 'Called the garage.' }), LIMITS)).toEqual([])
  })

  it('needs requested documents when sending back to DOCS_PENDING', () => {
    expect(actionProblems(form({ status: 'DOCS_PENDING' }), LIMITS)).toHaveLength(1)
    expect(
      actionProblems(form({ status: 'DOCS_PENDING', requestedDocuments: ['FIR'] }), LIMITS),
    ).toEqual([])
  })

  it('needs a customer-facing reason to reject', () => {
    expect(actionProblems(form({ status: 'REJECTED', internalNote: 'fraud?' }), LIMITS)).toEqual([
      'Give the customer a reason for the rejection.',
    ])
  })

  it('refuses an approval above the IDV', () => {
    expect(actionProblems(form({ status: 'APPROVED', approvedAmount: '500001' }), LIMITS)).toEqual([
      'The amount is above the IDV.',
    ])
  })

  it('needs a note to approve above the estimate', () => {
    expect(
      actionProblems(form({ status: 'APPROVED', approvedAmount: '25000' }), LIMITS),
    ).toHaveLength(1)
    expect(
      actionProblems(
        form({
          status: 'APPROVED',
          approvedAmount: '25000',
          internalNote: 'Surveyor added a part.',
        }),
        LIMITS,
      ),
    ).toEqual([])
  })

  it('rejects zero and fractional amounts', () => {
    expect(actionProblems(form({ status: 'APPROVED', approvedAmount: '0' }), LIMITS)).toHaveLength(
      1,
    )
    expect(
      actionProblems(form({ status: 'APPROVED', approvedAmount: '10.5' }), LIMITS),
    ).toHaveLength(1)
  })
})

describe('toOpsUpdate', () => {
  it('sends only the fields that belong to the status', () => {
    expect(
      toOpsUpdate(
        form({
          status: 'APPROVED',
          approvedAmount: '15000',
          requestedDocuments: ['RC'],
          publicMessage: '  ',
        }),
      ),
    ).toEqual({
      status: 'APPROVED',
      approved_amount_inr: 15000,
    })
  })

  it('sends requested documents with DOCS_PENDING', () => {
    expect(
      toOpsUpdate(
        form({ status: 'DOCS_PENDING', requestedDocuments: ['FIR'], internalNote: ' x ' }),
      ),
    ).toEqual({
      status: 'DOCS_PENDING',
      requested_documents: ['FIR'],
      internal_note: 'x',
    })
  })
})
