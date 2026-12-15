import { useState, type FormEvent } from 'react'
import { useLocation } from 'react-router'
import { LoaderCircle, UserPlus } from 'lucide-react'

import { Button } from '@/shared/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/shared/ui/field'
import { Input } from '@/shared/ui/input'

import { MIN_PASSWORD_LENGTH, type Registration } from '../api'
import { useRegister } from '../use-session'
import { PolicyFields } from './PolicyFields'

const EMPTY: Registration = { fullName: '', email: '', password: '', policyNo: '', regNo: '' }

/** Create an account: who you are, how you sign in, and the policy that proves it. */
export function RegisterForm() {
  const { state } = useLocation()
  const [details, setDetails] = useState<Registration>(() => ({
    ...EMPTY,
    policyNo: typeof state?.policyNo === 'string' ? state.policyNo : '',
    regNo: typeof state?.regNo === 'string' ? state.regNo : '',
  }))
  const registration = useRegister()
  const update = (changes: Partial<Registration>) =>
    setDetails((current) => ({ ...current, ...changes }))
  const passwordTooShort =
    details.password.length > 0 && details.password.length < MIN_PASSWORD_LENGTH
  const ready =
    details.fullName.trim() &&
    details.email.trim() &&
    details.password.length >= MIN_PASSWORD_LENGTH &&
    details.policyNo.trim() &&
    details.regNo.trim()

  const submit = (event: FormEvent) => {
    event.preventDefault()
    registration.mutate(details)
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <Field>
        <FieldLabel htmlFor="register-name">Your name</FieldLabel>
        <Input
          id="register-name"
          name="full_name"
          autoComplete="name"
          value={details.fullName}
          onChange={(event) => update({ fullName: event.target.value })}
          className="h-12 border-2 text-lg"
          required
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="register-email">Email</FieldLabel>
        <Input
          id="register-email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={details.email}
          onChange={(event) => update({ email: event.target.value })}
          className="h-12 border-2 text-lg"
          required
        />
      </Field>
      <Field data-invalid={passwordTooShort || undefined}>
        <FieldLabel htmlFor="register-password">Password</FieldLabel>
        <Input
          id="register-password"
          name="password"
          type="password"
          autoComplete="new-password"
          value={details.password}
          onChange={(event) => update({ password: event.target.value })}
          aria-invalid={passwordTooShort || undefined}
          className="h-12 border-2 text-lg"
          required
        />
        <FieldDescription>At least {MIN_PASSWORD_LENGTH} characters.</FieldDescription>
      </Field>
      <PolicyFields
        idPrefix="register"
        policyNo={details.policyNo}
        regNo={details.regNo}
        onChange={update}
      />
      {registration.isError ? <FieldError>{registration.error.message}</FieldError> : null}
      <Button
        type="submit"
        size="lg"
        className="h-12 w-full text-base font-bold"
        disabled={registration.isPending || !ready}
      >
        {registration.isPending ? (
          <LoaderCircle aria-hidden="true" className="animate-spin" />
        ) : (
          <UserPlus aria-hidden="true" />
        )}
        Create account
      </Button>
    </form>
  )
}
