import { ChevronDown, ReceiptText } from 'lucide-react'
import { Link } from 'react-router'
import { GarageScene } from './GarageScene'
import { PolicyEntry } from './PolicyEntry'
import { Term } from '@/shared/components/Term'

import { FormPart } from './FormPart'
import { FormRows } from './FormRows'
import { GarageSample } from './GarageSample'
import { SignUpLinks } from './SignUpLinks'
import { TryTheSums } from './TryTheSums'
import { WhoseTurn } from './WhoseTurn'

/** Public policy entry and a working example of the payout receipt. */
export function LandingPage() {
  return (
    <article>
      <header className="entry-bay">
        <div className="bay-inner">
          <div className="bay-copy">
            <h1>
              Find your
              <br className="desktop-break" /> policy<span>.</span>
            </h1>
            <p>
              File a motor claim, see what your policy pays, and follow the repair from one desk.
            </p>
            <PolicyEntry />
            <p className="entry-return">
              Already have an account?{' '}
              <Link to="/sign-in">
                Sign in <span aria-hidden="true">↗</span>
              </Link>
            </p>
          </div>
          <GarageScene />
        </div>
        <nav className="bay-foot" aria-label="Claim guide">
          <a href="#payout-guide">
            <ChevronDown aria-hidden="true" /> Explore the payout
          </a>
          <Link to="/sign-in#first-steps-title">Accident checklist ↗</Link>
        </nav>
      </header>
      <div className="mx-auto max-w-6xl px-4 pb-12">
        <section id="payout-guide" className="payout-guide">
          <div>
            <ReceiptText aria-hidden="true" className="mb-4 size-9 stroke-[1.25]" />
            <h2>
              Read your
              <br />
              payout receipt.
            </h2>
            <p>
              Follow each part of a garage quote through depreciation and the deductible to see how
              the final estimate is worked out.
            </p>
          </div>
          <TryTheSums />
        </section>

        <FormPart
          number={1}
          title="What happened"
          summary="A few short questions, in the order you'd tell a friend. Nothing you type is lost if you stop halfway."
        >
          <FormRows
            rows={[
              {
                label: 'Five short steps',
                detail:
                  'What happened, the damage, the garage, your documents, then one last check.',
              },
              {
                label: 'Photos from your phone',
                detail:
                  'Take them at the scene or add them later. You see each one before it goes.',
              },
              {
                label: 'Or just tell us',
                detail:
                  'Where the assistant is switched on, describe it in your own words and it fills the form in. You check everything before it is sent.',
              },
              {
                label: 'Your draft stays',
                detail:
                  'The form is saved on your phone as you go, so a dropped signal costs nothing.',
              },
            ]}
          />
        </FormPart>

        <FormPart
          number={2}
          title="What you'll get"
          summary="The payout is worked out while you fill the form in, from your policy and the garage's figures. No surprises after you send it."
        >
          <FormRows
            rows={[
              {
                label: 'Every line priced',
                detail: (
                  <>
                    Each part shows its price and its <Term term="depreciation" />, so you can see
                    why a bumper pays less than a windscreen.
                  </>
                ),
              },
              {
                label: 'Every deduction named',
                detail: (
                  <>
                    The <Term term="deductible" /> and the cap at your <Term term="IDV" /> are on
                    the receipt, not in the small print.
                  </>
                ),
              },
              {
                label: 'Your bonus, weighed',
                detail: (
                  <>
                    A paid claim resets your <Term term="NCB" />. When the bonus is worth more than
                    the claim pays, we say so before you send it, and you choose. Try the scraped
                    bumper above.
                  </>
                ),
              },
            ]}
          />
        </FormPart>

        <FormPart
          number={3}
          title="Where it's fixed"
          summary="Pick your city, then your garage. Network garages are marked, so you know who gets paid directly."
        >
          <div className="space-y-4">
            <GarageSample />
            <p className="text-graphite">
              At a network garage the repair is <Term term="cashless">cashless</Term>: we pay the
              garage. Anywhere else, you pay and we pay you back.
            </p>
          </div>
        </FormPart>

        <FormPart
          number={4}
          title="What happens next"
          summary="Your claim page always answers three things: what's happening, what we need from you, and what comes next."
        >
          <div className="space-y-4">
            <WhoseTurn />
            <FormRows
              rows={[
                {
                  label: 'Fast when it can be',
                  detail:
                    'A straightforward claim of ₹25,000 or less at a network garage can be approved straight away, with no wait for a person.',
                },
                {
                  label: 'A person when it matters',
                  detail:
                    'Bigger claims, thefts and anything unclear go to a claims handler. Only a person can turn a claim down, and they tell you why.',
                },
                {
                  label: 'Missing something?',
                  detail: 'Add documents or photos to the claim later, from the same page.',
                },
              ]}
            />
          </div>
        </FormPart>

        <footer className="bg-ink text-paper grid gap-8 px-4 py-10 md:grid-cols-[minmax(0,1fr)_auto] md:items-end md:px-8 md:py-12">
          <div className="space-y-3">
            <h2 className="text-headline font-black">Ready when you are.</h2>
            <p className="text-paper/80 max-w-[52ch]">
              If it has just happened: put your hazard lights on, move away from traffic, and call
              112 if anyone is hurt. The claim can wait until everyone is safe.
            </p>
          </div>
          <SignUpLinks inverted />
        </footer>
      </div>
    </article>
  )
}
