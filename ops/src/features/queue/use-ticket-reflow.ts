import { useLayoutEffect, useRef, type RefObject } from 'react'
import { gsap, MOTION_OK } from '@claimdesk/shared/motion'

import { LEAVE_MS } from './use-leaving-rows'

const REFLOW_SECONDS = 0.5
const ARRIVE_SECONDS = 0.45

/**
 * Animates the queue between refreshes (FLIP): tickets that moved slide from
 * where they were, new tickets arrive from the left and leaving ones go right.
 * Positions are layout offsets inside the list, so scrolling never skews them.
 * `signature` changes whenever the drawn rows change.
 */
export function useTicketReflow(list: RefObject<HTMLOListElement | null>, signature: string) {
  const lastTops = useRef<Map<string, number> | null>(null)
  useLayoutEffect(() => {
    const element = list.current
    if (!element) return
    const tickets = Array.from(element.querySelectorAll<HTMLElement>('.ticket[data-flip-id]'))
    const tops = new Map(tickets.map((ticket) => [ticket.dataset.flipId ?? '', ticket.offsetTop]))
    const previous = lastTops.current
    lastTops.current = tops
    if (!previous || !window.matchMedia(MOTION_OK).matches) return
    const arriving: HTMLElement[] = []
    for (const ticket of tickets) {
      const id = ticket.dataset.flipId ?? ''
      const before = previous.get(id)
      if (ticket.hasAttribute('data-leaving')) {
        gsap.to(ticket, { x: 56, opacity: 0, duration: LEAVE_MS / 1000, ease: 'power2.in' })
      } else if (before === undefined) {
        arriving.push(ticket)
      } else if (before !== tops.get(id)) {
        slide(ticket, before - (tops.get(id) ?? before))
      }
    }
    if (arriving.length)
      gsap.fromTo(
        arriving,
        { opacity: 0, x: -24 },
        {
          opacity: 1,
          x: 0,
          duration: ARRIVE_SECONDS,
          ease: 'expo.out',
          stagger: 0.05,
          clearProps: 'opacity,transform',
        },
      )
  }, [list, signature])
}

/** Moves a ticket from its old place to its new one; hover transitions pause meanwhile. */
function slide(ticket: HTMLElement, fromY: number) {
  ticket.classList.add('is-flipping')
  gsap.fromTo(
    ticket,
    { y: fromY },
    {
      y: 0,
      duration: REFLOW_SECONDS,
      ease: 'expo.out',
      clearProps: 'transform',
      onComplete: () => ticket.classList.remove('is-flipping'),
    },
  )
}
