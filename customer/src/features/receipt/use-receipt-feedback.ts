import { useRef } from 'react'

import type { Payout } from '@claimdesk/shared/api-types'

import { gsap, MOTION_OK, useGSAP } from '@/shared/lib/motion'

import { diffPayout, snapshotPayout, type ReceiptSnapshot } from './receipt-diff'

const LINE_FLASH_FROM = 0.22
const LINE_FLASH_MS = 320
const MARK_DRAW_MS = 180
const MARK_FADE_MS = 140

type Options = { payout: Payout; compareKey: string; rowIds?: (string | undefined)[] }

/**
 * Highlights what changed when a receipt receives a different payout for the same claim or
 * example: an amber wash behind each changed line and a short underline under the total. The
 * figures themselves are already final; a newer payout replaces the running highlight.
 */
export function useReceiptFeedback({ payout, compareKey, rowIds }: Options) {
  const root = useRef<HTMLElement>(null)
  const accepted = useRef<ReceiptSnapshot | null>(null)
  const next = snapshotPayout(compareKey, payout, rowIds)
  const signature = `${compareKey}|${next.total}|${[...next.lines].join(';')}`

  useGSAP(
    () => {
      const { changedKeys, totalChanged } = diffPayout(accepted.current, next)
      accepted.current = next
      const element = root.current
      if (!element || (changedKeys.length === 0 && !totalChanged)) return
      const media = gsap.matchMedia()
      media.add(MOTION_OK, () => {
        const flashes = changedKeys
          .map((key) =>
            element.querySelector<HTMLElement>(
              `[data-line-key="${CSS.escape(key)}"] [data-line-flash]`,
            ),
          )
          .filter((flash): flash is HTMLElement => flash !== null)
        if (flashes.length)
          gsap.fromTo(
            flashes,
            { opacity: LINE_FLASH_FROM },
            { opacity: 0, duration: LINE_FLASH_MS / 1000, ease: 'power1.out', overwrite: true },
          )
        const mark = element.querySelector<HTMLElement>('[data-total-mark]')
        if (totalChanged && mark)
          gsap
            .timeline()
            .fromTo(
              mark,
              { scaleX: 0, opacity: 1 },
              { scaleX: 1, duration: MARK_DRAW_MS / 1000, ease: 'power2.out', overwrite: true },
            )
            .to(mark, { opacity: 0, duration: MARK_FADE_MS / 1000, ease: 'power1.out' })
      })
      return () => media.revert()
    },
    { scope: root, dependencies: [signature], revertOnUpdate: true },
  )
  return root
}
