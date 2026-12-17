import { useId } from 'react'

import { Label } from '@/shared/ui/label'
import { RadioGroup, RadioGroupItem } from '@/shared/ui/radio-group'

type Props = { question: string; value: boolean | null; onChange: (value: boolean) => void }

/** A plain yes/no question as two large radio choices. */
export function YesNoField({ question, value, onChange }: Props) {
  const id = useId()
  return (
    <div className="border-hairline grid gap-3 border-b py-4 sm:grid-cols-[1fr_auto] sm:items-center">
      <p id={`${id}-question`} className="font-semibold">
        {question}
      </p>
      <RadioGroup
        aria-labelledby={`${id}-question`}
        className="flex gap-2"
        value={value === null ? '' : value ? 'yes' : 'no'}
        onValueChange={(next) => onChange(next === 'yes')}
      >
        {(['yes', 'no'] as const).map((option) => (
          <Label
            key={option}
            htmlFor={`${id}-${option}`}
            className="border-hairline bg-field has-[[data-state=checked]]:border-ink has-[[data-state=checked]]:bg-paper-2 flex h-11 min-w-20 cursor-pointer items-center gap-2 rounded-md border px-3 font-semibold"
          >
            <RadioGroupItem id={`${id}-${option}`} value={option} />
            {option === 'yes' ? 'Yes' : 'No'}
          </Label>
        ))}
      </RadioGroup>
    </div>
  )
}
