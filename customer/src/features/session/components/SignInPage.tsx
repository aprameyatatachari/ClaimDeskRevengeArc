import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { GarageScene } from '@/features/landing/components/GarageScene'
import { Camera, Car, Clock, ShieldCheck } from 'lucide-react'
import { useSearchParams } from 'react-router'

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs'

import { RegisterForm } from './RegisterForm'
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

/** First screen: the promise, then sign-in or sign-up, then what to do in the first minutes. */
export function SignInPage() {
  const [search] = useSearchParams()
  const { hash } = useLocation()
  useEffect(() => {
    if (hash === '#first-steps-title') document.getElementById('first-steps-title')?.focus()
  }, [hash])
  // The landing page's "Create your account" opens straight on the register tab.
  const firstTab = search.get('tab') === 'register' ? 'register' : 'sign-in'
  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 md:grid-cols-[1.15fr_1fr] md:gap-x-16 md:py-16">
      <section aria-labelledby="hero-title" className="bg-ink text-paper p-5 md:p-8">
        <h1
          id="hero-title"
          className="md:text-display text-[2.75rem] leading-[0.95] font-black tracking-[-0.04em]"
        >
          Your claim desk.
        </h1>
        <p className="text-paper/80 my-4 max-w-[46ch] text-base">
          File in a few short steps, see what you'll get before you send it, and follow every step
          after. No phone queues.
        </p>
        <GarageScene />
      </section>

      <section
        aria-labelledby="signin-title"
        className="border-ink self-start border-2 p-5 md:sticky md:top-8 md:row-span-2 md:p-8"
      >
        <h2 id="signin-title" className="sr-only">
          Your ClaimDesk account
        </h2>
        <Tabs defaultValue={firstTab}>
          <TabsList variant="ink" className="mb-6">
            <TabsTrigger value="sign-in">Sign in</TabsTrigger>
            <TabsTrigger value="register">Create account</TabsTrigger>
          </TabsList>
          <TabsContent value="sign-in">
            <SignInForm />
          </TabsContent>
          <TabsContent value="register">
            <p className="text-graphite mb-5 text-sm">
              New here? Use your policy number and vehicle registration to prove the policy is
              yours. You only do this once.
            </p>
            <RegisterForm />
          </TabsContent>
        </Tabs>
      </section>

      <section aria-labelledby="first-steps-title">
        <h2 id="first-steps-title" tabIndex={-1} className="text-xl font-black tracking-tight">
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
    </div>
  )
}
