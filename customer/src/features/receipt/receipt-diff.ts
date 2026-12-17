import type { Payout } from '@claimdesk/shared/api-types'

/** What a receipt remembers about the last payout it accepted, to compare the next one. */
export type ReceiptSnapshot = {
  /** The claim or example the payout belongs to. Payouts are only compared within one. */
  compareKey: string
  lines: Map<string, string>
  total: number
}

/** A stable key for each line: its draft row ID when there is one, else its position and name. */
export function lineKeys(payout: Payout, rowIds?: (string | undefined)[]): string[] {
  return payout.lines.map((line, index) => rowIds?.[index] ?? `${index}:${line.item}`)
}

export function snapshotPayout(
  compareKey: string,
  payout: Payout,
  rowIds?: (string | undefined)[],
): ReceiptSnapshot {
  const keys = lineKeys(payout, rowIds)
  return {
    compareKey,
    total: payout.payout_inr,
    lines: new Map(
      payout.lines.map((line, index) => [
        keys[index],
        `${line.amount_inr}:${line.depreciation_percent}:${line.after_depreciation_inr}`,
      ]),
    ),
  }
}

/**
 * Which lines and whether the total changed between two accepted payouts. A payout for a
 * different claim or example, or the very first one, changes nothing: there is nothing to compare.
 */
export function diffPayout(
  previous: ReceiptSnapshot | null,
  next: ReceiptSnapshot,
): { changedKeys: string[]; totalChanged: boolean } {
  if (!previous || previous.compareKey !== next.compareKey)
    return { changedKeys: [], totalChanged: false }
  const changedKeys = [...next.lines].filter(([key, value]) => previous.lines.get(key) !== value)
  return {
    changedKeys: changedKeys.map(([key]) => key),
    totalChanged: previous.total !== next.total,
  }
}
