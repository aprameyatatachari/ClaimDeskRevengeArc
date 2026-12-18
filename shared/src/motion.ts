import { useRef } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'

// Registered once per app runtime (DESIGN.md: one setup file). ScrollTrigger is not
// registered here on purpose: only the public landing scene uses it, and it loads
// it lazily, so staff pages and the filing form never download it.
gsap.registerPlugin(useGSAP)

export const MOTION_OK = '(prefers-reduced-motion: no-preference)'
export const MOTION_REDUCED = '(prefers-reduced-motion: reduce)'
export { gsap, useGSAP }

type ArrivalOptions = {
  /** Horizontal offset in px the element arrives from. Ignored when `narrowOpacityOnly` applies. */
  x?: number
  /** Vertical offset in px the element arrives from. */
  y?: number
  /** Starting opacity. The element is fully visible by default, so this stays close to 1. */
  fromOpacity: number
  durationMs: number
  ease: string
  /** At phone width, use opacity only (no lateral travel). */
  narrowOpacityOnly?: boolean
}

const NARROW = '(max-width: 639px)'

/**
 * Plays a short local arrival on the returned element whenever `identity` changes,
 * never on first mount. State, text and focus are already final; this only renders
 * feedback, and a newer identity cancels the running tween.
 */
export function useArrival<T extends HTMLElement>(identity: string, options: ArrivalOptions) {
  const root = useRef<T>(null)
  // Compare identities rather than counting runs, so Strict Mode's remount stays still.
  const previous = useRef(identity)
  const { x = 0, y = 0, fromOpacity, durationMs, ease, narrowOpacityOnly = false } = options
  useGSAP(
    () => {
      if (previous.current === identity) return
      previous.current = identity
      const element = root.current
      if (!element) return
      const media = gsap.matchMedia()
      media.add({ ok: MOTION_OK, narrow: NARROW }, (context) => {
        const { ok, narrow } = context.conditions ?? {}
        if (!ok) return
        const lateral = narrowOpacityOnly && narrow ? 0 : x
        gsap.fromTo(
          element,
          { opacity: fromOpacity, x: lateral, y },
          {
            opacity: 1,
            x: 0,
            y: 0,
            duration: durationMs / 1000,
            ease,
            overwrite: true,
            clearProps: 'opacity,transform',
          },
        )
      })
      return () => media.revert()
    },
    { dependencies: [identity, x], revertOnUpdate: true },
  )
  return root
}

const STATUS_FLASH_FROM = 0.2
const STATUS_FLASH_MS = 240

/**
 * Fades one tinted background behind a status that has just changed to a new
 * confirmed value. Silent on first render and when refetched data is identical.
 * Put an empty `<span data-flash aria-hidden="true" />` inside the returned element.
 */
export function useStatusFlash<T extends HTMLElement>(statusKey: string) {
  const root = useRef<T>(null)
  const previous = useRef(statusKey)
  useGSAP(
    () => {
      if (previous.current === statusKey) return
      previous.current = statusKey
      const flash = root.current?.querySelector<HTMLElement>('[data-flash]')
      if (!flash) return
      const media = gsap.matchMedia()
      media.add(MOTION_OK, () => {
        gsap.fromTo(
          flash,
          { opacity: STATUS_FLASH_FROM },
          { opacity: 0, duration: STATUS_FLASH_MS / 1000, ease: 'power1.out', overwrite: true },
        )
      })
      return () => media.revert()
    },
    { dependencies: [statusKey] },
  )
  return root
}
