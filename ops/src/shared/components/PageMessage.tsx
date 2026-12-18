import { AlertTriangle } from 'lucide-react'

import { Button } from '@/shared/ui/button'

type Props = { title: string; detail: string; actionLabel?: string; onAction?: () => void }

/** A full-width error or empty message with one way forward. */
export function PageMessage({ title, detail, actionLabel, onAction }: Props) {
  return (
    <div role="alert" className="border-ink bg-field rounded-md border p-6">
      <AlertTriangle aria-hidden="true" className="size-6" />
      <h2 className="mt-3 text-xl font-extrabold tracking-tight">{title}</h2>
      <p className="text-muted-foreground mt-1 max-w-prose">{detail}</p>
      {actionLabel && onAction ? (
        <Button className="mt-4" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  )
}
