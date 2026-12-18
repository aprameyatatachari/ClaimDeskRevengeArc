import type { ReactNode } from 'react'

type Props = { onClick: () => void; children: ReactNode }

/** The row's id, as a button that opens the row in the side panel. */
export function RowButton({ onClick, children }: Props) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="decoration-ink font-semibold underline-offset-4 hover:underline focus-visible:underline"
    >
      {children}
    </button>
  )
}
