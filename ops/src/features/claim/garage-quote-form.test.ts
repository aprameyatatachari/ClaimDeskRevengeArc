import { describe, expect, it } from 'vitest'

import {
  EMPTY_ROW,
  quoteProblems,
  quoteTotalInr,
  toEstimateLines,
  type QuoteRow,
} from './garage-quote-form'

const row = (changes: Partial<QuoteRow>): QuoteRow => ({ ...EMPTY_ROW, ...changes })

describe('quoteProblems', () => {
  it('needs at least one line', () => {
    expect(quoteProblems([EMPTY_ROW])).toEqual(['Add at least one line from the garage quotation.'])
  })

  it('needs a description and a positive amount on every filled line', () => {
    expect(quoteProblems([row({ amount: '500' }), row({ item: 'Door', amount: '0' })])).toEqual([
      'Describe every part or job.',
      'Every line needs an amount above ₹0.',
    ])
  })

  it('ignores rows left blank', () => {
    expect(quoteProblems([row({ item: 'Door', amount: '9000' }), EMPTY_ROW])).toEqual([])
  })
})

describe('toEstimateLines', () => {
  it('trims, rounds and drops blank rows', () => {
    const rows = [row({ item: ' Door ', partType: 'metal', amount: '9000.4' }), EMPTY_ROW]
    expect(toEstimateLines(rows)).toEqual([{ item: 'Door', part_type: 'metal', amount_inr: 9000 }])
  })
})

describe('quoteTotalInr', () => {
  it('adds only valid amounts', () => {
    expect(quoteTotalInr([row({ amount: '9000' }), row({ amount: 'abc' })])).toBe(9000)
  })
})
