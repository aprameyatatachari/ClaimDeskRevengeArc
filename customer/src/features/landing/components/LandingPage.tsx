import { useRef } from 'react'
import { Link } from 'react-router'
import { ArrowDown, ArrowUpRight } from 'lucide-react'
import { HeadlightRun } from './HeadlightRun'
import { TryTheSums } from './TryTheSums'
import { PolicyEntry } from './PolicyEntry'
import { useNightDrive } from '../use-night-drive'

/** A night drive leading from policy entry to a working estimate. */
export function LandingPage() {
  const experience = useRef<HTMLElement>(null)
  useNightDrive(experience)
  return (
    <article ref={experience} className="night-experience">
      <div className="drive-stage">
        <section className="road-scene">
          <div className="road-image" aria-hidden="true">
            <div className="road-photo">
              <HeadlightRun />
            </div>
          </div>
          <div className="road-dusk" aria-hidden="true" />
          <div className="road-title">
            <h1>
              ClaimDesk<span>.</span>
            </h1>
            <p>Motor claims, from incident to payout.</p>
            <a className="portal-action" href="#policy">
              Find your policy <ArrowUpRight aria-hidden="true" />
            </a>
          </div>
          <nav aria-label="Explore ClaimDesk" className="road-index">
            <a href="#policy">Policy access</a>
            <a href="#estimate">Payout preview</a>
            <Link to="/sign-in#first-steps-title">Accident checklist</Link>
          </nav>
          <a className="road-scroll" href="#policy" aria-label="Scroll to policy access">
            <ArrowDown />
          </a>
        </section>
      </div>
      <section id="policy" className="road-chapter">
        <div>
          <h2>Policy access</h2>
          <p>Use the policy and registration numbers on your documents.</p>
        </div>
        <div>
          <PolicyEntry />
          <div className="account-links">
            <Link to="/sign-in?tab=register">Create your account</Link>
            <Link to="/sign-in">Sign in</Link>
          </div>
        </div>
      </section>
      <section id="estimate" className="road-chapter">
        <div>
          <h2>
            Inside the
            <br />
            estimate.
          </h2>
          <p>Choose a repair and trace the difference between the garage quote and your payout.</p>
        </div>
        <TryTheSums />
      </section>
    </article>
  )
}
