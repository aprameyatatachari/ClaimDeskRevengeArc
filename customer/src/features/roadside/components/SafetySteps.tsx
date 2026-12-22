import { Phone } from 'lucide-react'

import { Button } from '@/shared/ui/button'

/** Safety before paperwork: what to do now, and two numbers that bring help. */
export function SafetySteps() {
  return (
    <section aria-labelledby="safety-title" className="roadside-safety">
      <h2 id="safety-title" className="roadside-safety-title">
        Is everyone safe?
      </h2>
      <ul className="roadside-safety-list">
        <li>Hazard lights on, engine off.</li>
        <li>Move people away from the traffic.</li>
        <li>If anyone is hurt, call 112 before anything else.</li>
      </ul>
      <div className="roadside-calls">
        <Button asChild size="lg" variant="signal">
          <a href="tel:112">
            <Phone aria-hidden="true" />
            Call 112, emergency
          </a>
        </Button>
        <Button asChild size="lg" variant="outline" className="on-dark">
          <a href="tel:1033">
            <Phone aria-hidden="true" />
            Call 1033, highway help
          </a>
        </Button>
      </div>
      <p className="roadside-safety-note">
        1033 is the national highway helpline, for an ambulance or a tow on national highways.
      </p>
    </section>
  )
}
