import { useGSAP } from '@gsap/react'
import gsap from 'gsap'

// Registered once for the whole app (DESIGN.md: one setup file).
gsap.registerPlugin(useGSAP)

export const MOTION_OK = '(prefers-reduced-motion: no-preference)'

export { gsap, useGSAP }
