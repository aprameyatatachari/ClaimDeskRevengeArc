import type { QueueRow } from './types'

export type DisplayRow = { row: QueueRow; isLeaving: boolean }

/**
 * The rows to draw while the queue changes: every current row, plus each row
 * that has just dropped out of the result, kept where it was so it can be
 * animated away instead of vanishing.
 */
export function withLeavingRows(previous: readonly QueueRow[], next: readonly QueueRow[]) {
  const nextIds = new Set(next.map((row) => row.claim_id))
  const display: DisplayRow[] = next.map((row) => ({ row, isLeaving: false }))
  previous.forEach((row, index) => {
    if (nextIds.has(row.claim_id)) return
    display.splice(insertionPoint(display, previous, index), 0, { row, isLeaving: true })
  })
  return display
}

/** Just after the nearest earlier row that is still drawn, or at the top. */
function insertionPoint(display: DisplayRow[], previous: readonly QueueRow[], index: number) {
  for (let earlier = index - 1; earlier >= 0; earlier -= 1) {
    const at = display.findIndex((entry) => entry.row.claim_id === previous[earlier].claim_id)
    if (at >= 0) return at + 1
  }
  return 0
}
