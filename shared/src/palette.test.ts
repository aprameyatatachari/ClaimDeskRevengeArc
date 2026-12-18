import { describe, expect, it } from 'vitest'

import { contrastRatio, PALETTE } from './palette'
import { customerStatusTone, staffStatusTone } from './status-tone'

const AA_TEXT = 4.5

describe('palette contrast', () => {
  it.each([
    ['ink on ivory', PALETTE.midnight, PALETTE.ivory],
    ['ivory on midnight', PALETTE.ivory, PALETTE.midnight],
    ['secondary text on ivory', PALETTE.graphite, PALETTE.ivory],
    ['secondary text on the second paper', PALETTE.graphite, PALETTE.paper2],
    ['ink on signal amber', PALETTE.midnight, PALETTE.amber],
    ['deep amber text on ivory', PALETTE.amberDeep, PALETTE.ivory],
    ['neutral status', PALETTE.neutralInk, PALETTE.neutralBg],
    ['approval status', PALETTE.approvalInk, PALETTE.approvalBg],
    ['error status', PALETTE.errorInk, PALETTE.errorBg],
    ['error text on ivory', PALETTE.errorInk, PALETTE.ivory],
    ['aluminium text on midnight', PALETTE.aluminium, PALETTE.midnight],
  ])('%s meets WCAG AA for body text', (_, foreground, background) => {
    expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(AA_TEXT)
  })

  it('measures black on white as 21:1', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21)
  })
})

describe('status tones', () => {
  it('asks the customer to act on missing documents and the NCB decision', () => {
    expect(customerStatusTone('needs_documents')).toBe('attention')
    expect(customerStatusTone('decision_needed')).toBe('attention')
  })

  it('shows a recommended rejection to staff as needing a reviewer, never as an error', () => {
    expect(staffStatusTone('REJECT_RECOMMENDED')).toBe('attention')
    expect(staffStatusTone('REJECTED')).toBe('error')
  })

  it('treats waiting on the garage as neutral on both sides', () => {
    expect(customerStatusTone('with_garage')).toBe('neutral')
    expect(staffStatusTone('AWAITING_GARAGE_QUOTE')).toBe('neutral')
  })
})
