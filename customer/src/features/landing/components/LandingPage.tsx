import { Term } from '@/shared/components/Term'

import { FormPart } from './FormPart'
import { FormRows } from './FormRows'
import { GarageSample } from './GarageSample'
import { SignUpLinks } from './SignUpLinks'
import { TryTheSums } from './TryTheSums'
import { WhoseTurn } from './WhoseTurn'

/*
 * Direction contract.
 * THESIS: the page is the claim form itself, filled in and already doing the sums. It refuses
 * the usual insurance hero of a smiling family, a stock car and a row of icon cards.
 * OWN-WORLD: the ClaimDesk printed sheet. White paper, ink type at weight 900, 2px ink rules,
 * square corners, the receipt with its inverted ink total. Yellow, blue and green keep their
 * meanings: your move, our move, done.
 * STORY: the visitor sees what they would get before they file, learns how the claim moves,
 * and opens an account with their policy number.
 * FIRST VIEWPORT: the promise and both ways in on the left; a live receipt on the right
 * that reprices as they switch example claims.
 * FORM: claim-form parts in claim order, seventh of seven structures; seed 13082bff.
 */

/** What ClaimDesk does for a policyholder, shown to anyone who isn't signed in. */
export function LandingPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:py-10">
      <article className="border-ink border-2">
        <header className="grid grid-cols-[minmax(0,1fr)] gap-10 px-4 py-8 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:gap-14 md:px-8 md:py-12">
          <div className="space-y-6">
            <h1 className="md:text-display text-[2.75rem] leading-[0.95] font-black tracking-[-0.04em] text-balance">
              The claim form that <span className="marker-text">does the sums</span> for you.
            </h1>
            <p className="text-graphite max-w-[46ch] text-lg leading-relaxed">
              File a car damage, theft, flood or glass claim on your SureDrive policy in a few short
              steps. See what you'll get, line by line, before you send it. Then follow every step
              without phoning anyone.
            </p>
            <SignUpLinks />
            <p className="text-graphite text-sm">
              New here? You'll need your policy number and your car's registration number.
            </p>
          </div>
          <TryTheSums />
        </header>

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
      </article>
    </div>
  )
}
