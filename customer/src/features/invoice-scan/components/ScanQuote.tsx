import { useRef } from 'react'
import { LoaderCircle, ScanText } from 'lucide-react'

import type { DraftLine } from '@/features/filing/draft'
import { Button } from '@/shared/ui/button'

import { useQuoteScan, type ScanState } from '../use-quote-scan'

const PHOTO_TYPES = 'image/jpeg,image/png,image/webp'

/** What the customer is offered, and told about their file, for each reader. */
const READERS = {
  server: {
    accept: `${PHOTO_TYPES},application/pdf`,
    inputLabel: "Photo or PDF of the garage's quote",
    action: 'Fill in from a photo or PDF of the quote',
    note: 'The file is sent to an outside AI service to be read. ClaimDesk doesn’t store it.',
  },
  device: {
    accept: PHOTO_TYPES,
    inputLabel: "Photo of the garage's quote",
    action: 'Fill in from a photo of the quote',
    note: 'The photo is read on this device and isn’t uploaded.',
  },
}

const TOTAL_NOTES = {
  match: 'Your lines add up to the total on the quote.',
  differ:
    'Your lines don’t add up to the total we read on the quote, so one may be wrong, missing or extra.',
  unknown: 'We couldn’t read a total to check them against.',
}

function doneText(state: Extract<ScanState, { status: 'done' }>): string {
  const count = state.addedRowIds.length
  const { unreadPages } = state
  return [
    `Added ${count} ${count === 1 ? 'line' : 'lines'}.`,
    state.fellBack
      ? 'The AI service couldn’t read the photo, so this device did, which is less accurate.'
      : null,
    unreadPages > 0
      ? `The last ${unreadPages === 1 ? 'page wasn’t' : `${unreadPages} pages weren’t`} read, so add any lines from there yourself.`
      : null,
    TOTAL_NOTES[state.total],
    'Check each amount and what it’s made of before you go on. Tax is left out.',
  ]
    .filter(Boolean)
    .join(' ')
}

function resultText(state: ScanState): string | null {
  switch (state.status) {
    case 'done':
      return doneText(state)
    case 'nothing-found':
      return state.wasPdf
        ? 'We couldn’t find any priced lines in that PDF. Check it’s the garage’s quote, or type the lines in.'
        : 'We couldn’t find any priced lines. Try a flat, well-lit photo of the whole quote, or type the lines in.'
    case 'failed':
      return state.wasPdf
        ? 'We couldn’t read that PDF. Try a photo of the quote instead, or type the lines in.'
        : 'We couldn’t read that photo. Try again, or type the lines in.'
    default:
      return null
  }
}

function buttonText(state: ScanState, action: string): string {
  if (state.status !== 'reading') return action
  return state.percent === null ? 'Reading the quote…' : `Reading the quote, ${state.percent}%`
}

type Props = { lines: DraftLine[]; onChange: (lines: DraftLine[]) => void }

/** Fill the estimate from the garage's quote, read by the server or on the customer's device. */
export function ScanQuote({ lines, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const { state, readsOnServer, scan, removeAdded } = useQuoteScan({ lines, onChange })
  const reader = readsOnServer ? READERS.server : READERS.device
  const isReading = state.status === 'reading'

  return (
    <div className="scan-quote">
      <input
        ref={input}
        type="file"
        accept={reader.accept}
        className="sr-only"
        tabIndex={-1}
        aria-label={reader.inputLabel}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void scan(file)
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
        {buttonText(state, reader.action)}
      </Button>
      <p className="scan-quote-note">{reader.note}</p>
      <p role="status" className="scan-quote-result">
        {resultText(state)}
      </p>
      {state.status === 'done' && state.addedRowIds.length > 0 ? (
        <button
          type="button"
          className="text-link mt-2 text-sm"
          onClick={() => removeAdded(state.addedRowIds)}
        >
          Remove the lines from this quote
        </button>
      ) : null}
    </div>
  )
}
