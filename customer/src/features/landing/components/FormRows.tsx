import type { ReactNode } from 'react'

export type FormRow = { label: string; detail: ReactNode }

/** Label and answer pairs on ruled lines, the way a printed form sets them. */
export function FormRows({ rows }: { rows: FormRow[] }) {
  return (
    <dl className="divide-hairline border-ink divide-y border-y-2">
      {rows.map((row) => (
        <div
          key={row.label}
          className="grid gap-1 py-4 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-6"
        >
          <dt className="font-bold">{row.label}</dt>
          <dd className="text-graphite leading-relaxed">{row.detail}</dd>
        </div>
      ))}
    </dl>
  )
}
