import type { AgentToolCall } from '@claimdesk/shared/agents'

import { describeToolCall } from './tool-labels'

function makeCall(overrides: Partial<AgentToolCall> = {}): AgentToolCall {
  return { name: 'get_my_policy', arguments: {}, result: {}, ok: true, ...overrides }
}

describe('describeToolCall', () => {
  it('names the city it found garages in', () => {
    expect(
      describeToolCall(makeCall({ name: 'list_garages', result: { city: 'bengaluru' } })),
    ).toBe('Found garages in Bengaluru')
  })

  it('gives the estimated payout in rupees', () => {
    const call = makeCall({ name: 'estimate_payout', result: { payout: { payout_inr: 3300 } } })

    expect(describeToolCall(call)).toBe('Estimated your payout: about ₹3,300')
  })

  it('never shows ₹0 when there is no repair estimate yet', () => {
    const call = makeCall({
      name: 'estimate_payout',
      result: { payout_pending: true, cashless: false },
    })

    expect(describeToolCall(call)).toBe(
      'Checked your payout: confirmed once the repair estimate is in',
    )
  })

  it('says the partner garage quotes a cashless repair', () => {
    const call = makeCall({
      name: 'estimate_payout',
      result: { payout_pending: true, cashless: true },
    })

    expect(describeToolCall(call)).toBe('Checked your payout: our partner garage will quote it')
  })

  it('names the claim type when checking documents', () => {
    const call = makeCall({
      name: 'get_required_documents',
      arguments: { claim_type: 'glass' },
    })

    expect(describeToolCall(call)).toMatch(/^Checked the documents needed for /)
  })

  it('says which claim was filed', () => {
    expect(
      describeToolCall(makeCall({ name: 'file_claim', result: { claim_id: 'CL-0121' } })),
    ).toBe('Filed claim CL-0121')
  })

  it('keeps a refused filing calm and free of technical detail', () => {
    const call = makeCall({ name: 'file_claim', ok: false, result: { error: 'garage_id: bad' } })

    expect(describeToolCall(call)).toBe(
      'Tried to file the claim; something still needs sorting out',
    )
  })
})
