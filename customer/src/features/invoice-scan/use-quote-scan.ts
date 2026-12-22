import { useEffect, useRef, useState } from 'react'
import { agentsStatusKey, fetchAgentsStatus } from '@claimdesk/shared/agents'
import { useQuery } from '@tanstack/react-query'

import { addScannedLines, type DraftLine } from '@/features/filing/draft'

import { checkTotal } from './parse-quote'
import { isPdf, readQuote, type QuoteReading } from './read-quote'

export type ScanState =
  | { status: 'idle' }
  /** `percent` is null while the server reads, which reports no progress. */
  | { status: 'reading'; percent: number | null }
  | { status: 'failed' | 'nothing-found'; wasPdf: boolean }
  | {
      status: 'done'
      addedRowIds: string[]
      total: ReturnType<typeof checkTotal>
      /** The server was meant to read it but couldn't, so this device did. */
      fellBack: boolean
      unreadPages: number
    }

type Options = { lines: DraftLine[]; onChange: (lines: DraftLine[]) => void }

/** Reads a quote into the estimate, and can take the lines it added out again. */
export function useQuoteScan({ lines, onChange }: Options) {
  // Reading takes seconds, and the customer may type meanwhile: add to what is there by then.
  const latestLines = useRef(lines)
  useEffect(() => {
    latestLines.current = lines
  }, [lines])
  const [state, setState] = useState<ScanState>({ status: 'idle' })
  const agents = useQuery({ queryKey: agentsStatusKey, queryFn: fetchAgentsStatus })
  // Until the server says it can, the photo stays on the device, as the note beside it promises.
  const readsOnServer = agents.data?.reads_quotes === true

  const addToEstimate = (quote: QuoteReading) => {
    const before = new Set(latestLines.current.map((line) => line.rowId))
    const estimate = addScannedLines(latestLines.current, quote.lines)
    onChange(estimate)
    setState({
      status: 'done',
      addedRowIds: estimate.flatMap(({ rowId }) => (rowId && !before.has(rowId) ? [rowId] : [])),
      total: checkTotal(estimate, quote.printedTotals),
      fellBack: readsOnServer && quote.readBy === 'device',
      unreadPages: quote.unreadPages,
    })
  }

  const scan = async (file: File) => {
    const wasPdf = isPdf(file)
    setState({ status: 'reading', percent: readsOnServer ? null : 0 })
    try {
      const quote = await readQuote(file, {
        useServer: readsOnServer,
        onDeviceProgress: (fraction) =>
          setState({ status: 'reading', percent: Math.round(fraction * 100) }),
      })
      if (quote.lines.length === 0) setState({ status: 'nothing-found', wasPdf })
      else addToEstimate(quote)
    } catch (error) {
      console.error('Reading the quote failed', error)
      setState({ status: 'failed', wasPdf })
    }
  }

  const removeAdded = (addedRowIds: string[]) => {
    onChange(lines.filter(({ rowId }) => !rowId || !addedRowIds.includes(rowId)))
    setState({ status: 'idle' })
  }

  return { state, readsOnServer, scan, removeAdded }
}
