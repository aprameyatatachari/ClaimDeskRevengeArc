import { cn } from '@/shared/lib/utils'

type Props = { className?: string }

/** The ClaimDesk wordmark: heavy type, with the desk drawn as a highlighter block. */
export function Wordmark({ className }: Props) {
  return (
    <span
      className={cn('inline-flex items-baseline text-xl font-black tracking-[-0.04em]', className)}
      aria-label="ClaimDesk"
    >
      <span aria-hidden="true">Claim</span>
      <span aria-hidden="true" className="bg-marker px-[0.12em]">
        Desk
      </span>
    </span>
  )
}
