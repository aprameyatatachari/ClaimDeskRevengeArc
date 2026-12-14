import { describe, expect, it } from 'vitest'

import { documentLabel, formatInr, formatRelative } from './format'

describe('formatInr', () => {
  it('groups rupees the Indian way', () => {
    expect(formatInr(125000)).toBe('₹1,25,000')
  })

  it('rounds to whole rupees', () => {
    expect(formatInr(6749.5)).toBe('₹6,750')
  })

  it('shows a dash for missing amounts', () => {
    expect(formatInr(null)).toBe('—')
    expect(formatInr(undefined)).toBe('—')
  })
})

describe('formatRelative', () => {
  const now = new Date('2026-12-14T12:00:00')

  it('describes a deadline in hours when it is close', () => {
    expect(formatRelative('2026-12-14T17:00:00', now)).toBe('in 5 hours')
  })

  it('describes older times in days', () => {
    expect(formatRelative('2026-12-10T12:00:00', now)).toBe('4 days ago')
  })

  it('calls anything under an hour away "within the hour"', () => {
    expect(formatRelative('2026-12-14T12:20:00', now)).toBe('within the hour')
  })
})

describe('documentLabel', () => {
  it('names known documents in plain words', () => {
    expect(documentLabel('FIR')).toBe('Police FIR')
  })

  it('falls back to a readable version of unknown codes', () => {
    expect(documentLabel('SOME_NEW_DOC')).toBe('some new doc')
  })
})
