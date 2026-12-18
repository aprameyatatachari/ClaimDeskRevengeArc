import type { CSSProperties, ReactNode } from 'react'
import type { StatusTone } from '../status-tone'

// Drawn icons, one per tone, in one 1.75 stroke so the four read as a set.
const ICONS: Record<StatusTone, ReactNode> = {
  attention: (
    <>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M8 4.6v4.2M8 11.2v.2" />
    </>
  ),
  neutral: (
    <>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M8 4.8V8l2.2 1.4" />
    </>
  ),
  approval: (
    <>
      <circle cx="8" cy="8" r="6.25" />
      <path d="m5.2 8.2 1.9 1.9 3.8-4" />
    </>
  ),
  error: (
    <>
      <circle cx="8" cy="8" r="6.25" />
      <path d="m5.8 5.8 4.4 4.4m0-4.4-4.4 4.4" />
    </>
  ),
}

type Props = {
  tone: StatusTone
  /** The status in words. Always shown: colour and icon only reinforce it. */
  label: string
  size?: 'sm' | 'lg'
  className?: string
  style?: CSSProperties
}

/** A claim status as tone, icon and words together. */
export function StatusMarker({ tone, label, size = 'sm', className, style }: Props) {
  return (
    <span
      className={className ? `status-marker ${className}` : 'status-marker'}
      data-tone={tone}
      data-size={size}
      style={style}
    >
      <svg
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {ICONS[tone]}
      </svg>
      {label}
    </span>
  )
}
