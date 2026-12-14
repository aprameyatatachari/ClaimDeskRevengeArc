import { useRef } from 'react'
import { Camera, Car, Clock, ShieldCheck } from 'lucide-react'

import { gsap, MOTION_OK, useGSAP } from '@/shared/lib/motion'

import { SignInForm } from './SignInForm'

const FIRST_STEPS = [
  {
    icon: ShieldCheck,
    title: 'Make everyone safe',
    text: 'Hazard lights on. Move away from traffic. Call 112 if anyone is hurt.',
  },
  {
    icon: Camera,
    title: 'Take photos',
    text: 'The damage up close, the whole car, and the scene. You will upload them here.',
  },
  {
    icon: Car,
    title: 'Note the details',
    text: "The other vehicle's number, the place and the time. Don't admit fault on the spot.",
  },
  {
    icon: Clock,
    title: 'Tell us within 7 days',
    text: 'Claims reported later need an extra check and take longer.',
  },
]

/** First screen: calm the first minute, then find the policy. */
export function SignInPage() {
  const root = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      gsap.matchMedia().add(MOTION_OK, () => {
        gsap.from('[data-sweep]', {
          scaleX: 0,
          transformOrigin: 'left center',
          duration: 0.7,
          ease: 'expo.out',
          delay: 0.15,
        })
      })
    },
    { scope: root },
  )

  return (
    <div
      ref={root}
      className="mx-auto grid max-w-6xl gap-10 px-4 py-8 md:grid-cols-[1.15fr_1fr] md:gap-16 md:py-16"
    >
      <section aria-labelledby="hero-title">
        <h1
          id="hero-title"
          className="md:text-display text-[2.75rem] leading-[0.95] font-black tracking-[-0.04em]"
        >
          Bad day on the road?{' '}
          <span className="relative inline-block">
            <span
              data-sweep
              aria-hidden="true"
              className="bg-marker absolute inset-x-[-0.08em] inset-y-[0.08em] -z-10"
            />
            Let's sort the claim.
          </span>
        </h1>
        <p className="text-graphite mt-5 max-w-[46ch] text-lg leading-relaxed">
          File in a few short steps, see what you'll get before you send it, and follow every step
          after. No phone queues.
        </p>

        <h2 className="mt-10 text-sm font-extrabold tracking-[0.06em] uppercase">
          Right after an accident
        </h2>
        <ol className="divide-ink border-ink mt-3 divide-y-2 border-y-2">
          {FIRST_STEPS.map((step) => (
            <li key={step.title} className="flex gap-4 py-4">
              <step.icon aria-hidden="true" className="mt-0.5 size-6 shrink-0" />
              <div>
                <p className="font-bold">{step.title}</p>
                <p className="text-graphite text-sm">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section
        aria-labelledby="signin-title"
        className="border-ink self-start border-2 p-5 md:sticky md:top-8 md:p-8"
      >
        <h2 id="signin-title" className="text-2xl font-black tracking-[-0.03em]">
          Find your policy
        </h2>
        <p className="text-graphite mt-1 mb-6 text-sm">
          No password needed. We match both numbers.
        </p>
        <SignInForm />
      </section>
    </div>
  )
}
