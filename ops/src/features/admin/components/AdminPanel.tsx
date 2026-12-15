import type { ReactNode } from 'react'

type Props = { title: string; children: ReactNode }

/** The side panel the admin pages edit in: a 2px ink box with a title bar. */
export function AdminPanel({ title, children }: Props) {
  return (
    <section aria-label={title} className="border-ink self-start border-2">
      <h2 className="border-ink bg-paper-2 border-b-2 px-4 py-2 text-sm font-black">{title}</h2>
      <div className="space-y-4 p-4">{children}</div>
    </section>
  )
}
