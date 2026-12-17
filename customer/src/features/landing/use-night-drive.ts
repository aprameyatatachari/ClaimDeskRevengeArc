import type { RefObject } from 'react'
import { gsap, MOTION_OK, useGSAP } from '@/shared/lib/motion'
import { followPan, headScale, ROAD_VIEWBOX, trailDash } from './night-drive'

const NARROW_SCENE = '(max-width: 700px)'
/** Seconds the scene takes to catch up with the scrollbar, so the car glides. */
const SCRUB_LAG_S = 0.6
const WIDE_PUSH_IN = 1.14
const NARROW_PUSH_IN = 1.06
const PARALLAX_X_PX = 18
const PARALLAX_Y_PX = 12

/**
 * Motion for the landing page's night drive. Scrolling through the opening scene
 * drives one car down the photographed road while the camera pushes in and the
 * scene darkens into policy access. With reduced motion nothing here runs and the
 * scene stays a still photograph.
 */
export function useNightDrive(scope: RefObject<HTMLElement | null>) {
  useGSAP(
    () => {
      const media = gsap.matchMedia()
      media.add(MOTION_OK, () => {
        playArrival()
        const root = scope.current
        if (!root) return
        driveOnScroll(root)
        return revealChapters(root)
      })
      media.add(`${MOTION_OK} and (pointer: fine)`, () => {
        const scene = scope.current?.querySelector<HTMLElement>('.road-scene')
        return scene ? followPointer(scene) : undefined
      })
      return () => media.revert()
    },
    { scope },
  )
}

function playArrival() {
  gsap
    .timeline({ defaults: { ease: 'expo.out' } })
    .from('.road-photo', { filter: 'brightness(0.45)', duration: 1.6, ease: 'power2.out' })
    .from('.road-title h1', { y: 26, opacity: 0.4, duration: 1 }, 0.05)
    .from(
      '.road-title p, .portal-action',
      { y: 12, opacity: 0.5, stagger: 0.08, duration: 0.8 },
      0.2,
    )
}

function driveOnScroll(root: HTMLElement) {
  const stage = root.querySelector<HTMLElement>('.drive-stage')
  const photo = root.querySelector<HTMLElement>('.road-photo')
  const route = root.querySelector<SVGPathElement>('.headlight-route')
  if (!stage || !photo || !route) return
  const narrow = window.matchMedia(NARROW_SCENE)
  const paintCar = carPainter({ root, photo, route, narrow })
  const car = { progress: 0 }
  paintCar(0)

  gsap
    .timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: stage, start: 'top top', end: 'bottom bottom', scrub: SCRUB_LAG_S },
    })
    .to(car, { progress: 1, duration: 1, onUpdate: () => paintCar(car.progress) }, 0)
    .to(
      photo,
      { scale: narrow.matches ? NARROW_PUSH_IN : WIDE_PUSH_IN, duration: 1, ease: 'power1.in' },
      0,
    )
    .to('.road-index, .road-scroll', { opacity: 0, duration: 0.12 }, 0)
    .to(
      '.road-title',
      { yPercent: -35, opacity: 0, filter: 'blur(10px)', duration: 0.42, ease: 'power2.in' },
      0.06,
    )
    .to('.headlight-flare', { opacity: 1, duration: 0.14, ease: 'power2.in' }, 0.78)
    .to('.road-dusk', { opacity: 1, duration: 0.3, ease: 'power1.in' }, 0.7)
}

type CarPainterOptions = {
  root: HTMLElement
  photo: HTMLElement
  route: SVGPathElement
  narrow: MediaQueryList
}

/** Positions the headlights, their lit tails and, on narrow screens, the camera pan. */
function carPainter({ root, photo, route, narrow }: CarPainterOptions) {
  const routeLength = route.getTotalLength()
  const head = root.querySelector<SVGGElement>('.headlight-head')
  const headSize = root.querySelector<SVGGElement>('.headlight-scale')
  const tails = Array.from(root.querySelectorAll<SVGPathElement>('.headlight-tail'))
  let panned = false
  return (progress: number) => {
    const distance = routeLength * progress
    const point = route.getPointAtLength(distance)
    head?.setAttribute('transform', `translate(${point.x} ${point.y})`)
    headSize?.setAttribute('transform', `scale(${headScale(progress)})`)
    for (const tail of tails) {
      const { dasharray, dashoffset } = trailDash(distance, Number(tail.dataset.tail), routeLength)
      tail.setAttribute('stroke-dasharray', dasharray)
      tail.setAttribute('stroke-dashoffset', String(dashoffset))
    }
    if (!narrow.matches) {
      // A rotated phone can cross into the wide layout; drop the pan once.
      if (panned) gsap.set(photo, { xPercent: 0, x: 0 })
      panned = false
      return
    }
    panned = true
    const pan = followPan({
      headFraction: point.x / ROAD_VIEWBOX.width,
      imageWidth: photo.offsetWidth,
      viewportWidth: root.clientWidth,
    })
    // xPercent centres the wide photograph; GSAP owns the whole transform here.
    gsap.set(photo, { xPercent: -50, x: pan })
  }
}

function revealChapters(root: HTMLElement) {
  if (!('IntersectionObserver' in window)) return
  const reveals = new Map<Element, gsap.core.Tween>()
  root.querySelectorAll('.road-chapter').forEach((chapter) => {
    const tween = gsap.from(chapter.children, {
      paused: true,
      immediateRender: false,
      y: 24,
      opacity: 0.6,
      duration: 0.9,
      stagger: 0.09,
      ease: 'expo.out',
    })
    reveals.set(chapter, tween)
  })
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        reveals.get(entry.target)?.play()
        observer.unobserve(entry.target)
      }
    },
    { threshold: 0.08 },
  )
  reveals.forEach((_, chapter) => observer.observe(chapter))
  return () => observer.disconnect()
}

function followPointer(scene: HTMLElement) {
  const moveX = gsap.quickTo('.road-image', 'x', { duration: 0.8, ease: 'power3.out' })
  const moveY = gsap.quickTo('.road-image', 'y', { duration: 0.8, ease: 'power3.out' })
  const move = (event: PointerEvent) => {
    const bounds = scene.getBoundingClientRect()
    moveX((event.clientX / bounds.width - 0.5) * PARALLAX_X_PX)
    moveY(((event.clientY - bounds.top) / bounds.height - 0.5) * PARALLAX_Y_PX)
  }
  scene.addEventListener('pointermove', move)
  return () => scene.removeEventListener('pointermove', move)
}
