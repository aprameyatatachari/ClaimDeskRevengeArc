import { ScrollTrigger } from 'gsap/ScrollTrigger'

import { HEADLAMP } from '@claimdesk/shared/art/headlamp'
import { gsap, MOTION_OK } from '@/shared/lib/motion'

import { buildGlintPath, pointAlong, type GlintPath } from './lens-path'

// Loaded lazily by the landing page only, so no other route downloads ScrollTrigger.
gsap.registerPlugin(ScrollTrigger)

/** Wide screens with a mouse and motion allowed get the scroll-linked handoff. */
export const SCENE_QUERY = `(min-width: 1024px) and (pointer: fine) and ${MOTION_OK}`
/** The ignition plays wherever the desktop crop shows and motion is allowed. */
const IGNITION_QUERY = `(min-width: 768px) and ${MOTION_OK}`

const GLINT_PEAK = 0.85
const IGNITION_GLINT_PEAK = 0.65

type Parts = {
  hero: HTMLElement
  lens: HTMLElement
  lensInner: HTMLElement
  image: HTMLImageElement
  overlay: HTMLElement
  glint: HTMLElement
  sweep: HTMLElement
  ignitionGlint: HTMLElement
  rule: HTMLElement
}

function findParts(root: HTMLElement): Parts | null {
  const pick = <T extends Element>(selector: string) => root.querySelector<T>(selector)
  const parts = {
    hero: pick<HTMLElement>('[data-scene="hero"]'),
    lens: pick<HTMLElement>('[data-scene="lens"]'),
    lensInner: pick<HTMLElement>('[data-scene="lens-inner"]'),
    image: pick<HTMLImageElement>('[data-scene="lens"] img'),
    overlay: pick<HTMLElement>('[data-scene="overlay"]'),
    glint: pick<HTMLElement>('[data-scene="glint"]'),
    sweep: pick<HTMLElement>('[data-scene="sweep"]'),
    ignitionGlint: pick<HTMLElement>('[data-scene="ignition-glint"]'),
    rule: pick<HTMLElement>('[data-receipt-rule]'),
  }
  return Object.values(parts).every(Boolean) ? (parts as Parts) : null
}

/**
 * The landing page's one authored moment. On load the lens settles with a brief glint and,
 * on desktop, the lamp comes alive: a WebGL light follows the pointer across its facets and
 * flutes. As the visitor scrolls past the hero a single amber reflection travels along a lens
 * ridge and lands on the example receipt's total rule. Returns the teardown.
 */
export function startLensScene(root: HTMLElement): () => void {
  const parts = findParts(root)
  if (!parts) return () => {}
  const media = gsap.matchMedia(root)
  media.add(IGNITION_QUERY, () => ignite(parts))
  media.add(SCENE_QUERY, () => {
    bindHandoff(parts)
    return lightLamp(parts)
  })
  // Fonts change the receipt's height; measure again once they settle.
  void document.fonts?.ready.then(() => ScrollTrigger.refresh())
  return () => media.revert()
}

function ignite({ lensInner, image, ignitionGlint }: Parts) {
  // A restored scroll position, or a visitor already scrolling, skips the ignition.
  if (window.scrollY > 0) return
  const origin = `${(HEADLAMP.reflector.x / HEADLAMP.desktop.width) * 100}% ${(HEADLAMP.reflector.y / HEADLAMP.desktop.height) * 100}%`
  const timeline = gsap.timeline({ paused: true })
  timeline
    .fromTo(
      lensInner,
      { scale: 1.025, transformOrigin: origin },
      { scale: 1, duration: 0.48, ease: 'power2.out' },
      0,
    )
    .fromTo(
      ignitionGlint,
      { opacity: 0 },
      { opacity: IGNITION_GLINT_PEAK, duration: 0.28, ease: 'sine.inOut' },
      0.1,
    )
    .to(ignitionGlint, { opacity: 0, duration: 0.34, ease: 'sine.inOut' }, 0.38)
  const takeOver = () => timeline.progress(1).kill()
  window.addEventListener('scroll', takeOver, { once: true, passive: true })
  const decoded = image.complete ? Promise.resolve() : image.decode().catch(() => undefined)
  void decoded.then(() => {
    if (window.scrollY === 0 && timeline.isActive() === false && timeline.progress() === 0)
      timeline.play()
  })
  return () => window.removeEventListener('scroll', takeOver)
}

/** Hands the hero lamp to the live WebGL light, fetched only where the scene runs. */
function lightLamp({ lensInner, hero }: Parts) {
  let isCancelled = false
  let stopLight = () => {}
  void import('./headlamp-light').then(({ startHeadlampLight }) => {
    if (!isCancelled) stopLight = startHeadlampLight({ host: lensInner, hero })
  })
  return () => {
    isCancelled = true
    stopLight()
  }
}

function bindHandoff({ hero, lens, overlay, glint, sweep, rule }: Parts) {
  let path: GlintPath = { points: [{ x: 0, y: 0 }], distances: [0], length: 0 }
  let ruleBox = { x: 0, y: 0, width: 0 }
  const travel = { along: 0, across: 0 }
  const setX = gsap.quickSetter(glint, 'x', 'px')
  const setY = gsap.quickSetter(glint, 'y', 'px')

  // All layout reads happen here, on refresh, never per frame.
  const measure = () => {
    const origin = overlay.getBoundingClientRect()
    const art = lens.getBoundingClientRect()
    const line = rule.getBoundingClientRect()
    ruleBox = { x: line.left - origin.left, y: line.top - origin.top, width: line.width }
    path = buildGlintPath(art, origin, { x: ruleBox.x, y: ruleBox.y })
    gsap.set(sweep, { x: ruleBox.x, y: ruleBox.y, width: ruleBox.width })
    paint()
  }
  const paint = () => {
    const point =
      travel.across > 0
        ? { x: ruleBox.x + ruleBox.width * travel.across, y: ruleBox.y }
        : pointAlong(path, travel.along)
    setX(point.x)
    setY(point.y)
  }

  measure()
  gsap
    .timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: hero,
        start: 'bottom 90%',
        endTrigger: rule,
        end: 'top 65%',
        scrub: true,
        invalidateOnRefresh: true,
        onRefresh: measure,
      },
    })
    .fromTo(glint, { opacity: 0 }, { opacity: GLINT_PEAK, duration: 0.2 }, 0)
    .fromTo(travel, { along: 0 }, { along: 0.2, duration: 0.2, onUpdate: paint }, 0)
    .to(travel, { along: 1, duration: 0.45, onUpdate: paint }, 0.2)
    .fromTo(sweep, { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: 0.25 }, 0.65)
    .fromTo(travel, { across: 0 }, { across: 1, duration: 0.25, onUpdate: paint }, 0.65)
    .to([glint, sweep], { opacity: 0, duration: 0.1 }, 0.9)
}
