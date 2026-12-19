import { useEffect, useRef, useState } from 'react'
import { LoaderCircle, ScanText } from 'lucide-react'

import { addScannedLines, type DraftLine } from '@/features/filing/draft'
import { Button } from '@/shared/ui/button'

import { checkTotal, parseQuote } from '../parse-quote'
import { readText } from '../read-text'

const ACCEPTED = 'image/jpeg,image/png,image/webp'

type ScanState =
  | { status: 'idle' }
  | { status: 'reading'; percent: number }
  | { status: 'failed' | 'nothing-found' }
  | { status: 'done'; addedRowIds: string[]; total: ReturnType<typeof checkTotal> }

const TOTAL_NOTES = {
  match: 'Your lines add up to the total on the quote.',
  differ:
    'Your lines don’t add up to the total we read on the quote, so one may be wrong, missing or extra.',
  unknown: 'We couldn’t read a total to check them against.',
}

function resultText(state: ScanState): string | null {
  switch (state.status) {
    case 'done': {
      const count = state.addedRowIds.length
      return `Added ${count} ${count === 1 ? 'line' : 'lines'}. ${TOTAL_NOTES[state.total]} Check each amount and what it’s made of before you go on. Tax is left out.`
    }
    case 'nothing-found':
      return 'We couldn’t find any priced lines. Try a flat, well-lit photo of the whole quote, or type the lines in.'
    case 'failed':
      return 'We couldn’t read that photo. Try again, or type the lines in.'
    default:
      return null
  }
}

type Props = { lines: DraftLine[]; onChange: (lines: DraftLine[]) => void }

/** Fill the estimate from a photo of the garage's quote, read on the customer's own device. */
export function ScanQuote({ lines, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null)
  // Reading takes seconds, and the customer may type meanwhile: add to what is there by then.
  const latestLines = useRef(lines)
  useEffect(() => {
    latestLines.current = lines
  }, [lines])
  const [state, setState] = useState<ScanState>({ status: 'idle' })
  const isReading = state.status === 'reading'

  const scan = async (photo: File) => {
    setState({ status: 'reading', percent: 0 })
    try {
      const text = await readText(photo, (fraction) =>
        setState({ status: 'reading', percent: Math.round(fraction * 100) }),
      )
      const quote = parseQuote(text)
      if (quote.lines.length === 0) return setState({ status: 'nothing-found' })
      const before = new Set(latestLines.current.map((line) => line.rowId))
      const estimate = addScannedLines(latestLines.current, quote.lines)
      onChange(estimate)
      setState({
        status: 'done',
        addedRowIds: estimate.flatMap(({ rowId }) => (rowId && !before.has(rowId) ? [rowId] : [])),
        total: checkTotal(estimate, quote.printedTotals),
      })
    } catch (error) {
      console.error('Reading the quote failed', error)
      setState({ status: 'failed' })
    }
  }

  const removeAdded = (addedRowIds: string[]) => {
    onChange(lines.filter(({ rowId }) => !rowId || !addedRowIds.includes(rowId)))
    setState({ status: 'idle' })
  }

  return (
    <div className="scan-quote">
      <input
        ref={input}
        type="file"
        accept={ACCEPTED}
        className="sr-only"
        tabIndex={-1}
        aria-label="Photo of the garage's quote"
        onChange={(event) => {
          const photo = event.target.files?.[0]
          event.target.value = ''
          if (photo) void scan(photo)
        }}
      />
      <Button
        type="button"
        variant="outline"
        className="h-11"
        disabled={isReading}
        onClick={() => input.current?.click()}
      >
        {isReading ? (
          <LoaderCircle aria-hidden="true" className="animate-spin" />
        ) : (
          <ScanText aria-hidden="true" />
        )}
        {isReading ? `Reading the quote, ${state.percent}%` : 'Fill in from a photo of the quote'}
      </Button>
      <p className="scan-quote-note">The photo is read on this device and isn’t uploaded.</p>
      <p role="status" className="scan-quote-result">
        {resultText(state)}
      </p>
      {state.status === 'done' && state.addedRowIds.length > 0 ? (
        <button
          type="button"
          className="text-link mt-2 text-sm"
          onClick={() => removeAdded(state.addedRowIds)}
        >
          Remove the lines from this photo
        </button>
      ) : null}
    </div>
  )
}
