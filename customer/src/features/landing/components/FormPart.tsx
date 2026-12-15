import type { ReactNode } from 'react'

type Props = { number: number; title: string; summary: string; children: ReactNode }

/**
 * One part of the claim, laid out like a part of a printed claim form. The parts run in
 * the order a claim does, so the numbers tell the reader where they are.
 */
export function FormPart({ number, title, summary, children }: Props) {
  const id = `part-${number}`
  return (
    <section aria-labelledby={id} className="border-ink border-t-2">
      <h2
        id={id}
        className="border-ink md:text-headline flex items-baseline gap-3 border-b px-4 py-3 text-2xl font-black tracking-tight md:px-8"
      >
        <span className="text-graphite tabular text-base font-bold">Part {number}</span>
        {title}
      </h2>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 px-4 py-6 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] md:gap-12 md:px-8 md:py-10">
        <p className="text-graphite max-w-[40ch] text-lg leading-relaxed">{summary}</p>
        <div>{children}</div>
      </div>
    </section>
  )
}
