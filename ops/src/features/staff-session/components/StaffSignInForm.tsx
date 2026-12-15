import { useState, type FormEvent } from 'react'
import { ArrowRight, LoaderCircle } from 'lucide-react'

import { Button } from '@/shared/ui/button'
import { Field, FieldError, FieldLabel } from '@/shared/ui/field'
import { Input } from '@/shared/ui/input'

import { useStaffSignIn } from '../use-staff-session'

const DEMO_PASSWORD = 'claimdesk-demo'
const DEMO_ACCOUNTS = [
  { email: 'ops@claimdesk.test', label: 'Kavya · Ops' },
  { email: 'senior@claimdesk.test', label: 'Rohan · Senior ops' },
  { email: 'admin@claimdesk.test', label: 'Meera · Admin' },
]

/** Email and password for staff, with the demo accounts one tap away. */
export function StaffSignInForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const signIn = useStaffSignIn()

  const submit = (event: FormEvent) => {
    event.preventDefault()
    signIn.mutate({ email, password })
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <Field>
        <FieldLabel htmlFor="staff-email">Work email</FieldLabel>
        <Input
          id="staff-email"
          name="email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="h-11 border-2"
          required
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="staff-password">Password</FieldLabel>
        <Input
          id="staff-password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="h-11 border-2"
          required
        />
      </Field>
      {signIn.isError ? <FieldError>{signIn.error.message}</FieldError> : null}
      <Button
        type="submit"
        size="lg"
        className="h-11 w-full font-bold"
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
          Demo accounts (synthetic data). Click one to fill it in:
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
