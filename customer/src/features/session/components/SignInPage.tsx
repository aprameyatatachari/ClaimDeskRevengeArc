import { Link, useLocation, useSearchParams } from 'react-router'

import { LensMark } from '@claimdesk/shared/desk/LensMark'

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs'

import { RegisterForm } from './RegisterForm'
import { SignInForm } from './SignInForm'

/** Pages a signed-out visitor can be sent here from, named so they know where they'll land. */
const DESTINATIONS: [prefix: string, label: string][] = [
  ['/claims/new', 'filing your claim'],
  ['/claims/', 'your claim'],
  ['/assistant', 'the claim assistant'],
  ['/account', 'your account'],
]

function destinationLabel(pathname: string): string | null {
  return DESTINATIONS.find(([prefix]) => pathname.startsWith(prefix))?.[1] ?? null
}

/** Sign in or create an account, in one quiet column. Shown in place on any protected page. */
export function SignInPage() {
  const [search] = useSearchParams()
  const { pathname } = useLocation()
  const destination = destinationLabel(pathname)
  // The landing page's "Create your account" opens straight on the register tab.
  const firstTab = search.get('tab') === 'register' ? 'register' : 'sign-in'
  return (
    <div className="auth-page">
      <section aria-labelledby="signin-title" className="auth-card">
        <span className="auth-lens">
          <LensMark />
        </span>
        <h1 id="signin-title" className="auth-title">
          Your claims, in one place
        </h1>
        <p className="auth-lead">
          {destination
            ? `Sign in and we’ll take you straight to ${destination}.`
            : 'File a claim, see how the payout adds up, and follow it to the end.'}
        </p>
        <Tabs defaultValue={firstTab} className="mt-6">
          <TabsList variant="ink" className="mb-6 w-full">
            <TabsTrigger value="sign-in">Sign in</TabsTrigger>
            <TabsTrigger value="register">Create account</TabsTrigger>
          </TabsList>
          <TabsContent value="sign-in">
            <SignInForm />
          </TabsContent>
          <TabsContent value="register">
            <p className="text-graphite mb-5 text-sm">
              Use your policy number and vehicle registration to prove the policy is yours. You only
              do this once.
            </p>
            <RegisterForm />
          </TabsContent>
        </Tabs>
      </section>
      <p className="auth-foot">
        Just had an accident?{' '}
        <Link to="/#help" className="text-link">
          What to do in the first minutes
        </Link>
      </p>
    </div>
  )
}
