import type { ReactNode } from 'react'

type Props = { title: string; children: ReactNode }

/** The side panel the admin pages edit in: a 2px ink box with a title bar. */
export function AdminPanel({ title, children }: Props) {
  return (
    <section aria-label={title} className="staff-panel self-start">
      <h2 className="staff-panel-title">{title}</h2>
      <div className="space-y-4 p-4">{children}</div>
    </section>
  )
}
