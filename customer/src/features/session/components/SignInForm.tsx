import { useState, type FormEvent } from 'react'
import { ArrowRight, LoaderCircle } from 'lucide-react'

import { Button } from '@/shared/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/shared/ui/field'
import { Input } from '@/shared/ui/input'

import { useSignIn } from '../use-session'

const DEMO_POLICIES = [
  { policyNo: 'MP-1006', regNo: 'KA-03-LM-4321', label: 'Neha · Baleno' },
  { policyNo: 'MP-1011', regNo: 'GJ-01-WX-7788', label: 'Manoj · Dzire' },
  { policyNo: 'MP-1002', regNo: 'MH-12-CD-5678', label: 'Sneha · Swift' },
  { policyNo: 'MP-1022', regNo: 'MH-01-EF-0911', label: 'Aditya · Porsche 911' },
  { policyNo: 'MP-1027', regNo: 'RJ-14-NP-3500', label: 'Harsh · Royal Enfield' },
]

/** Find your policy with the two numbers printed on your policy and RC. */
export function SignInForm() {
  const [policyNo, setPolicyNo] = useState('')
  const [regNo, setRegNo] = useState('')
  const signIn = useSignIn()

  const submit = (event: FormEvent) => {
    event.preventDefault()
    signIn.mutate({ policyNo, regNo })
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <Field>
        <FieldLabel htmlFor="policy-no">Policy number</FieldLabel>
        <Input
          id="policy-no"
          name="policy_no"
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="MP-1006"
          value={policyNo}
          onChange={(event) => setPolicyNo(event.target.value)}
          className="h-12 border-2 text-lg"
          required
        />
        <FieldDescription>It's on the first page of your policy document.</FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor="reg-no">Car registration number</FieldLabel>
        <Input
          id="reg-no"
          name="reg_no"
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="KA-03-LM-4321"
          value={regNo}
          onChange={(event) => setRegNo(event.target.value)}
          className="h-12 border-2 text-lg"
          required
        />
        <FieldDescription>Spaces and dashes don't matter.</FieldDescription>
      </Field>
      {signIn.isError ? <FieldError>{signIn.error.message}</FieldError> : null}
      <Button
        type="submit"
        size="lg"
        className="h-12 w-full text-base font-bold"
        disabled={signIn.isPending || !policyNo.trim() || !regNo.trim()}
      >
        {signIn.isPending ? (
          <LoaderCircle aria-hidden="true" className="animate-spin" />
        ) : (
          <ArrowRight aria-hidden="true" />
        )}
        Find my policy
      </Button>
      <div className="border-hairline border-t pt-4">
        <p className="text-muted-foreground text-xs font-semibold">
          Demo policies (synthetic data). Tap one to fill it in:
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {DEMO_POLICIES.map((demo) => (
            <Button
              key={demo.policyNo}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setPolicyNo(demo.policyNo)
                setRegNo(demo.regNo)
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
