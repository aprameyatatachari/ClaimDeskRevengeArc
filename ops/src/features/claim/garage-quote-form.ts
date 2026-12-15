import type { EstimateLine } from '@claimdesk/shared/api-types'

/** One row of the garage quotation as typed: the amount stays text until it's checked. */
export type QuoteRow = { item: string; partType: string; amount: string }

export const PART_TYPES = ['metal', 'plastic', 'rubber', 'fibreglass', 'glass', 'paint', 'labour']
export const MAX_QUOTE_LINES = 50
export const EMPTY_ROW: QuoteRow = { item: '', partType: 'metal', amount: '' }

const isBlank = (row: QuoteRow) => row.item.trim() === '' && row.amount.trim() === ''

/** What stops the quotation being saved, in plain words; empty when it can be saved. */
export function quoteProblems(rows: QuoteRow[]): string[] {
  const filled = rows.filter((row) => !isBlank(row))
  if (filled.length === 0) return ['Add at least one line from the garage quotation.']
  const problems: string[] = []
  if (filled.some((row) => row.item.trim() === '')) problems.push('Describe every part or job.')
  if (filled.some((row) => !(Number(row.amount) > 0)))
    problems.push('Every line needs an amount above ₹0.')
  if (filled.length > MAX_QUOTE_LINES) problems.push(`Use at most ${MAX_QUOTE_LINES} lines.`)
  return problems
}

/** The rows as estimate lines for the API, skipping rows left blank. */
export function toEstimateLines(rows: QuoteRow[]): EstimateLine[] {
  return rows
    .filter((row) => !isBlank(row))
    .map((row) => ({
      item: row.item.trim(),
      part_type: row.partType,
      amount_inr: Math.round(Number(row.amount)),
    }))
}

/** The quotation total, counting only amounts that are numbers. */
export function quoteTotalInr(rows: QuoteRow[]): number {
  return rows.reduce((total, row) => total + (Number(row.amount) > 0 ? Number(row.amount) : 0), 0)
}
