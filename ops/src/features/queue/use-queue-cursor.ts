import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { gsap, MOTION_OK } from '@claimdesk/shared/motion'

const GLIDE_SECONDS = 0.34

/**
 * A light bar on the selected ticket's edge that glides to the next selection on
 * j/k instead of jumping, so the eye follows the move. Returns the bar's ref.
 * `position` changes whenever the selection or the rows change.
 */
export function useQueueCursor(list: RefObject<HTMLOListElement | null>, position: string) {
  const cursor = useRef<HTMLSpanElement>(null)
  const placed = useRef(false)
  useLayoutEffect(() => {
    const bar = cursor.current
    const selected = list.current?.querySelector<HTMLElement>('[aria-current="true"]')
    if (!bar) return
    if (!selected) {
      gsap.set(bar, { opacity: 0 })
      placed.current = false
      return
    }
    const target = { ...placement(selected), opacity: 1 }
    if (!placed.current || !window.matchMedia(MOTION_OK).matches) gsap.set(bar, target)
    else gsap.to(bar, { ...target, duration: GLIDE_SECONDS, ease: 'expo.out', overwrite: true })
    placed.current = true
  }, [list, position])
  // Tickets change height when the window resizes: keep the bar on its ticket.
  useEffect(() => {
    const element = list.current
    if (!element) return
    const observer = new ResizeObserver(() => {
      const selected = element.querySelector<HTMLElement>('[aria-current="true"]')
      if (selected && cursor.current) gsap.set(cursor.current, placement(selected))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [list])
  return cursor
}

/** Over the selected ticket's left border, its full height. */
function placement(ticket: HTMLElement) {
  return { x: ticket.offsetLeft - 1, y: ticket.offsetTop, height: ticket.offsetHeight }
}
