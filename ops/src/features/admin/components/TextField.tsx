import type { ComponentProps } from 'react'

import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'

type Props = Omit<ComponentProps<typeof Input>, 'id' | 'onChange'> & {
  id: string
  label: string
  onValueChange: (value: string) => void
}

/** A labelled text input for the admin forms. */
export function TextField({ id, label, onValueChange, className, ...inputProps }: Props) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        className={className ?? 'border-ink h-9'}
        onChange={(event) => onValueChange(event.target.value)}
        {...inputProps}
      />
    </div>
  )
}
