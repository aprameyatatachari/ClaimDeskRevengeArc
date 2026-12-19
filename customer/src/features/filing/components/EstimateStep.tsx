import type { EstimateLine } from '@claimdesk/shared/api-types'
import { formatInr, PART_TYPE_LABELS } from '@claimdesk/shared/format'
import { Plus, Trash2 } from 'lucide-react'

import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'

import { ScanQuote } from '@/features/invoice-scan'

import type { ClaimDraft } from '../draft'

const CUSTOMER_PART_TYPES = ['metal', 'plastic', 'rubber', 'fibreglass', 'glass', 'paint', 'labour']
const NEW_LINE: EstimateLine = { item: '', part_type: 'metal', amount_inr: 0 }

type Props = {
  draft: ClaimDraft
  update: (changes: Partial<ClaimDraft>) => void
  selectedRow?: string
  onReturn: () => void
  /** Replaces the guidance above the lines when the estimate isn't part of filing. */
  intro?: string
}

const FILING_INTRO =
  "Copy each line from the garage's quote. Don't have it yet? Skip this, file now, and add the estimate document later. Your payout preview updates as you type."

/** The garage's estimate, one line per part or job, copied from their quote. */
export function EstimateStep({
  draft,
  update,
  selectedRow,
  onReturn,
  intro = FILING_INTRO,
}: Props) {
  if (draft.claimType === 'theft') {
    return (
      <p className="border-ink rounded-md border p-4">
        For a stolen car there's no repair estimate. We pay your insured value (IDV) less the ₹1,000
        deductible once the police confirm the car hasn't been found.
      </p>
    )
  }

  const lines = draft.estimate
  const setLine = (index: number, changes: Partial<EstimateLine>) =>
    update({ estimate: lines.map((line, i) => (i === index ? { ...line, ...changes } : line)) })

  return (
    <div className="space-y-4">
      <p className="text-graphite text-sm">{intro}</p>
      <ScanQuote lines={lines} onChange={(estimate) => update({ estimate })} />
      <ol className="space-y-3">
        {lines.map((line, index) => (
          <li
            key={line.rowId}
            data-selected={selectedRow === line.rowId || undefined}
            className="border-hairline bg-field data-[selected]:border-ink data-[selected]:bg-sky grid grid-cols-2 gap-2 rounded-md border p-3 xl:grid-cols-[minmax(0,1fr)_8rem_6rem_auto] xl:items-end"
          >
            <div className="col-span-2 xl:col-span-1">
              <Label htmlFor={`item-${line.rowId}`} className="text-xs">
                Part or job
              </Label>
              <Input
                id={`item-${line.rowId}`}
                value={line.item}
                placeholder="Rear bumper"
                maxLength={120}
                onChange={(event) => setLine(index, { item: event.target.value })}
                className="mt-1 h-10"
              />
            </div>
            <div>
              <Label htmlFor={`type-${index}`} className="text-xs">
                Made of
              </Label>
              <Select
                value={line.part_type}
                onValueChange={(part_type) => setLine(index, { part_type })}
              >
                <SelectTrigger id={`type-${index}`} className="mt-1 h-10 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CUSTOMER_PART_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {PART_TYPE_LABELS[type]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor={`amount-${index}`} className="text-xs">
                Amount (₹)
              </Label>
              <Input
                id={`amount-${index}`}
                inputMode="numeric"
                value={line.amount_inr ? String(line.amount_inr) : ''}
                placeholder="0"
                onChange={(event) =>
                  setLine(index, { amount_inr: Number(event.target.value.replace(/\D/g, '')) || 0 })
                }
                className="tabular mt-1 h-10 text-right"
              />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="col-span-2 size-10 justify-self-end sm:col-span-1"
              aria-label={`Remove ${line.item || `line ${index + 1}`}`}
              onClick={() => update({ estimate: lines.filter((_, i) => i !== index) })}
            >
              <Trash2 aria-hidden="true" />
            </Button>
            {selectedRow === line.rowId && (
              <button
                type="button"
                className="col-span-full justify-self-start text-sm font-semibold underline"
                onClick={onReturn}
              >
                Back to payout receipt
              </button>
            )}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          className="h-11"
          onClick={() =>
            update({ estimate: [...lines, { ...NEW_LINE, rowId: crypto.randomUUID() }] })
          }
        >
          <Plus aria-hidden="true" />
          Add a line
        </Button>
        {lines.length > 0 ? (
          <p className="text-sm">
            Garage total{' '}
            <span className="tabular font-semibold">
              {formatInr(lines.reduce((sum, line) => sum + (line.amount_inr || 0), 0))}
            </span>
          </p>
        ) : null}
      </div>
    </div>
  )
}
