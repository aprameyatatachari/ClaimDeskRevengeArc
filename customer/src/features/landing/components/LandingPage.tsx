import { useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router'
import { ArrowRight } from 'lucide-react'

import { HEADLAMP } from '@claimdesk/shared/art/headlamp'

import { Button } from '@/shared/ui/button'

import { FIRST_STEPS } from '../first-steps'
import { EstimateTry } from './EstimateTry'
import { HandoverSlip } from './HandoverSlip'
import { PolicyEntry } from './PolicyEntry'

/** The public page: a headlamp, a working example receipt, the handover slip and a way in. */
export function LandingPage() {
  const scene = useRef<HTMLDivElement>(null)
  useLensScene(scene)
  useSectionFromHash()

  return (
    <article className="landing">
      <div ref={scene} className="landing-scene">
        <section data-scene="hero" aria-labelledby="hero-title" className="hero">
          <div className="hero-copy">
            <h1 id="hero-title">See how your claim adds up.</h1>
            <p>
              See how we work out your payout and what happens next, from filing to the garage
              quote.
            </p>
            <div className="hero-actions">
              <Button asChild variant="signal" size="lg">
                <Link to="/claims/new">
                  Start a claim <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="hero-secondary">
                <Link to="/sign-in">Sign in</Link>
              </Button>
            </div>
          </div>
          <div className="hero-art" data-scene="lens">
            <div className="hero-lens" data-scene="lens-inner">
              <picture>
                <source
                  media="(max-width: 767px)"
                  srcSet={HEADLAMP.phone.src}
                  width={HEADLAMP.phone.width}
                  height={HEADLAMP.phone.height}
                />
                <img
                  src={HEADLAMP.desktop.src}
                  width={HEADLAMP.desktop.width}
                  height={HEADLAMP.desktop.height}
                  alt="A car headlamp up close: silver reflector, ribbed glass and an amber side marker."
                  fetchPriority="high"
                  decoding="async"
                />
              </picture>
              <span className="ignition-glint" data-scene="ignition-glint" aria-hidden="true" />
            </div>
          </div>
        </section>

        <section id="estimate" aria-labelledby="estimate-title" className="estimate">
          <EstimateTry />
        </section>

        <div className="lens-overlay" data-scene="overlay" aria-hidden="true">
          <span className="lens-sweep" data-scene="sweep" />
          <span className="lens-glint" data-scene="glint" />
        </div>
      </div>

      <section id="handoff" aria-labelledby="handoff-title" className="handoff">
        <div className="landing-inner">
          <h2 id="handoff-title" tabIndex={-1} className="landing-h2">
            Always know whose move it is.
          </h2>
          <p className="landing-lede">
            Every claim says who has it and what happens next. Choose a stage to see how the slip
            changes.
          </p>
          <HandoverSlip />
        </div>
      </section>

      <section id="help" aria-labelledby="help-title" className="help">
        <div className="landing-inner help-grid">
          <div>
            <h2 id="help-title" tabIndex={-1} className="landing-h2">
              Right after an accident
            </h2>
            <ol className="first-steps">
              {FIRST_STEPS.map((step) => (
                <li key={step.title}>
                  <step.icon aria-hidden="true" />
                  <div>
                    <p className="font-semibold">{step.title}</p>
                    <p className="text-graphite text-sm">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="entry-panel">
            <h2 className="entry-title">New to ClaimDesk?</h2>
            <p className="text-graphite text-sm">
              Use the policy and registration numbers on your documents. You only do this once.
            </p>
            <PolicyEntry />
            <p className="entry-alt">
              Already have an account? <Link to="/sign-in">Sign in</Link>
            </p>
          </div>
        </div>
      </section>
    </article>
  )
}

/** Loads the scroll scene after first paint; hero text and actions never wait for it. */
function useLensScene(scene: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const root = scene.current
    if (!root) return
    let teardown: (() => void) | undefined
    let cancelled = false
    void import('../lens-scene').then(({ startLensScene }) => {
      if (!cancelled) teardown = startLensScene(root)
    })
    return () => {
      cancelled = true
      teardown?.()
    }
  }, [scene])
}

/** Arriving from another page at /#help (or any section), move focus to that section's heading. */
function useSectionFromHash() {
  const { hash } = useLocation()
  useEffect(() => {
    if (!hash) return
    const section = document.getElementById(hash.slice(1))
    if (!section) return
    const heading = section.matches('h1, h2') ? section : section.querySelector('h2')
    section.scrollIntoView({ block: 'start' })
    if (heading instanceof HTMLElement) heading.focus({ preventScroll: true })
  }, [hash])
}
