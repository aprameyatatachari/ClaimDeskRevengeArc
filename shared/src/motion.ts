import { useRef } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

// Registered once for both apps (DESIGN.md: one setup file).
gsap.registerPlugin(useGSAP, ScrollTrigger)
export const MOTION_OK = '(prefers-reduced-motion: no-preference)'
export { gsap, ScrollTrigger, useGSAP }

/** Ease in a new destination or selected item without remounting its controls. */
export function useViewArrival<T extends HTMLElement>(identity: string, lateral = 0) {
  const root = useRef<T>(null)
  useGSAP(
    () => {
      const element = root.current
      if (!element) return
      const media = gsap.matchMedia()
      media.add(MOTION_OK, () => {
        gsap.fromTo(
          element,
          { opacity: 0.72, ...(lateral ? { x: lateral } : {}) },
          {
            opacity: 1,
            ...(lateral ? { x: 0 } : {}),
            duration: 0.28,
            ease: 'expo.out',
            clearProps: lateral ? 'opacity,transform' : 'opacity',
          },
        )
      })
      return () => media.revert()
    },
    { scope: root, dependencies: [identity, lateral], revertOnUpdate: true },
  )
  return root
}
