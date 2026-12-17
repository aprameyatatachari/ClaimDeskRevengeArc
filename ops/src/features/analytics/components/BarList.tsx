import { cn } from '@/shared/lib/utils'

type Item = { label: string; value: number; tone?: 'default' | 'alert' }

type Props = {
  items: Item[]
  label: string
  format?: (value: number) => string
  className?: string
}

/** A labelled horizontal bar per item: one series, so ink bars and the value written beside each. */
export function BarList({ items, label, format = String, className }: Props) {
  const max = Math.max(1, ...items.map((item) => item.value))
  if (items.length === 0) return <p className="text-graphite text-sm">No data yet.</p>
  return (
    <ul aria-label={label} className={cn('space-y-1.5', className)}>
      {items.map((item) => (
        <li
          key={item.label}
          className="grid grid-cols-[minmax(7rem,12rem)_1fr_3.5rem] items-center gap-3 text-sm"
        >
          <span className="truncate font-semibold" title={item.label}>
            {item.label}
          </span>
          <span className="bg-paper-2 h-3 overflow-hidden rounded-sm" aria-hidden="true">
            <span
              className={cn(
                'block h-full rounded-sm',
                item.tone === 'alert' ? 'bg-alarm' : 'bg-ink',
              )}
              style={{ width: `${(item.value / max) * 100}%` }}
            />
          </span>
          <span className="tabular text-right font-semibold">{format(item.value)}</span>
        </li>
      ))}
    </ul>
  )
}
