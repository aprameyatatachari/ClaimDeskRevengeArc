import { useState, type FormEvent } from 'react'
import { ArrowRight, LoaderCircle } from 'lucide-react'

import { Button } from '@/shared/ui/button'
import { Field, FieldError, FieldLabel } from '@/shared/ui/field'
import { Input } from '@/shared/ui/input'

import { useSignIn } from '../use-session'

const DEMO_PASSWORD = 'claimdesk-demo'
const DEMO_ACCOUNTS = [
  { email: 'neha@demo.claimdesk.test', label: 'Neha · Baleno' },
  { email: 'manoj@demo.claimdesk.test', label: 'Manoj · Dzire' },
  { email: 'sneha@demo.claimdesk.test', label: 'Sneha · Swift' },
  { email: 'aditya@demo.claimdesk.test', label: 'Aditya · Porsche 911' },
  { email: 'harsh@demo.claimdesk.test', label: 'Harsh · Royal Enfield' },
]

/** Email and password, with the demo accounts one tap away. */
export function SignInForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const signIn = useSignIn()

  const submit = (event: FormEvent) => {
    event.preventDefault()
    signIn.mutate({ email, password })
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <Field>
        <FieldLabel htmlFor="signin-email">Email</FieldLabel>
        <Input
          id="signin-email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="h-12 border-2 text-lg"
          required
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="signin-password">Password</FieldLabel>
        <Input
          id="signin-password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="h-12 border-2 text-lg"
          required
        />
      </Field>
      {signIn.isError ? <FieldError>{signIn.error.message}</FieldError> : null}
      <Button
        type="submit"
        size="lg"
        className="h-12 w-full text-base font-bold"
        disabled={signIn.isPending || !email.trim() || !password}
      >
        {signIn.isPending ? (
          <LoaderCircle aria-hidden="true" className="animate-spin" />
        ) : (
          <ArrowRight aria-hidden="true" />
        )}
        Sign in
      </Button>
      <div className="border-hairline border-t pt-4">
        <p className="text-muted-foreground text-xs font-semibold">
          Demo accounts (synthetic data). Tap one to fill it in:
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {DEMO_ACCOUNTS.map((demo) => (
            <Button
              key={demo.email}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setEmail(demo.email)
                setPassword(DEMO_PASSWORD)
              }}
            >
              {demo.label}
            </Button>
          ))}
        </div>
      </div>
    </form>
  )
}
