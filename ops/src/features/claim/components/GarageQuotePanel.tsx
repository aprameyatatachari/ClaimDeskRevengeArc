import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { formatInr, PART_TYPE_LABELS } from '@claimdesk/shared/format'
import { LoaderCircle, Plus, X } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'

import { addGarageQuote, opsClaimKey } from '../api'
import {
  EMPTY_ROW,
  MAX_QUOTE_LINES,
  PART_TYPES,
  quoteProblems,
  quoteTotalInr,
  toEstimateLines,
  type QuoteRow,
} from '../garage-quote-form'
import type { OpsClaim } from '../types'

/** Enter the partner garage's quotation for a cashless claim, then the rules run again. */
export function GarageQuotePanel({ claim }: { claim: OpsClaim }) {
  const [rows, setRows] = useState<QuoteRow[]>([EMPTY_ROW])
  const [showProblems, setShowProblems] = useState(false)
  const queryClient = useQueryClient()
  const problems = quoteProblems(rows)
  const updateRow = (index: number, changes: Partial<QuoteRow>) =>
    setRows((current) => current.map((row, at) => (at === index ? { ...row, ...changes } : row)))

  const save = useMutation({
    mutationFn: () => addGarageQuote(claim.claim_id, toEstimateLines(rows)),
    onSuccess: (updated) => {
      queryClient.setQueryData(opsClaimKey(claim.claim_id), updated)
      void queryClient.invalidateQueries({ queryKey: ['queue'] })
      toast.success(`Quotation added. ${claim.claim_id} is now ${updated.status}`)
    },
  })

  const submit = () => {
    if (problems.length > 0) return setShowProblems(true)
    save.mutate()
  }

  return (
    <section aria-labelledby="garage-quote-title" className="border-ink border-2">
      <h2
        id="garage-quote-title"
        className="border-ink bg-sky border-b-2 px-4 py-2 text-sm font-black"
      >
        Add garage quotation
      </h2>
      <div className="space-y-3 p-4">
        <p className="text-sm">
          Cashless repair at {claim.garage?.name ?? 'a partner garage'}. Enter the lines from their
          quotation; the rules then work out the payout.
        </p>
        <ol className="space-y-3">
          {rows.map((row, index) => (
            <li key={index} className="border-ink/30 space-y-1.5 border-b pb-3">
              <div className="flex items-center justify-between">
                <Label htmlFor={`quote-item-${index}`}>Line {index + 1}</Label>
                {rows.length > 1 ? (
                  <button
                    type="button"
                    aria-label={`Remove line ${index + 1}`}
                    className="text-graphite hover:text-ink"
                    onClick={() => setRows((current) => current.filter((_, at) => at !== index))}
                  >
                    <X aria-hidden="true" className="size-4" />
                  </button>
                ) : null}
              </div>
              <Input
                id={`quote-item-${index}`}
                className="border-ink h-9"
                placeholder="Part or job, e.g. Front bumper"
                value={row.item}
                onChange={(event) => updateRow(index, { item: event.target.value })}
              />
              <div className="grid grid-cols-[1fr_7rem] gap-2">
                <Select
                  value={row.partType}
                  onValueChange={(partType) => updateRow(index, { partType })}
                >
                  <SelectTrigger
                    aria-label={`Line ${index + 1} type`}
                    className="border-ink h-9 w-full"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PART_TYPES.map((type) => (
                      <SelectItem key={type} value={type}>
                        {PART_TYPE_LABELS[type] ?? type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  aria-label={`Line ${index + 1} amount in rupees`}
                  inputMode="numeric"
                  className="tabular border-ink h-9"
                  placeholder="₹"
                  value={row.amount}
                  onChange={(event) =>
                    updateRow(index, { amount: event.target.value.replace(/[^\d.]/g, '') })
                  }
                />
              </div>
            </li>
          ))}
        </ol>
        <div className="flex items-center justify-between">
          <Button
            variant="outline"
            size="sm"
            className="border-ink"
            disabled={rows.length >= MAX_QUOTE_LINES}
            onClick={() => setRows((current) => [...current, EMPTY_ROW])}
          >
            <Plus aria-hidden="true" />
            Add line
          </Button>
          <p className="text-sm">
            Quoted <span className="tabular font-bold">{formatInr(quoteTotalInr(rows))}</span>
          </p>
        </div>
        {showProblems && problems.length > 0 ? (
          <ul
            role="alert"
            className="border-alarm bg-alarm-soft text-alarm list-inside list-disc border p-3 text-sm"
          >
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        ) : null}
        {save.isError ? (
          <p role="alert" className="border-alarm bg-alarm-soft text-alarm border p-3 text-sm">
            {save.error.message}
          </p>
        ) : null}
        <Button className="h-10 w-full font-bold" disabled={save.isPending} onClick={submit}>
          {save.isPending ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : null}
          Save quotation and run the rules
        </Button>
      </div>
    </section>
  )
}
