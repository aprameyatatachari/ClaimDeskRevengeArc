import { useEffect, useRef, useState } from 'react'
import { MOTION_OK } from '@claimdesk/shared/motion'

import { withLeavingRows, type DisplayRow } from './queue-motion'
import type { QueueRow } from './types'

/** How long a claim that left the result stays on screen while it slides away. */
export const LEAVE_MS = 420

const settledRows = (rows: readonly QueueRow[]): DisplayRow[] =>
  rows.map((row) => ({ row, isLeaving: false }))

/**
 * The queue's rows, with claims that just dropped out of the same view kept
 * for a moment so they can leave visibly. A new view or filter starts clean.
 */
export function useLeavingRows(rows: readonly QueueRow[], resultKey: string) {
  const [display, setDisplay] = useState(() => settledRows(rows))
  const last = useRef({ rows, resultKey })
  useEffect(() => {
    const previous = last.current
    last.current = { rows, resultKey }
    if (previous.rows === rows) return
    const canAnimate = previous.resultKey === resultKey && window.matchMedia(MOTION_OK).matches
    const next = canAnimate ? withLeavingRows(previous.rows, rows) : settledRows(rows)
    setDisplay(next)
    if (!next.some((entry) => entry.isLeaving)) return
    const timer = window.setTimeout(() => setDisplay(settledRows(rows)), LEAVE_MS)
    return () => window.clearTimeout(timer)
  }, [rows, resultKey])
  return display
}
