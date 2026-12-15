import { Field, FieldDescription, FieldLabel } from '@/shared/ui/field'
import { Input } from '@/shared/ui/input'

type Props = {
  idPrefix: string
  policyNo: string
  regNo: string
  onChange: (changes: { policyNo?: string; regNo?: string }) => void
}

/** The two numbers that prove a policy is yours: on the policy document and on the RC. */
export function PolicyFields({ idPrefix, policyNo, regNo, onChange }: Props) {
  return (
    <>
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-policy-no`}>Policy number</FieldLabel>
        <Input
          id={`${idPrefix}-policy-no`}
          name="policy_no"
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="MP-1001"
          value={policyNo}
          onChange={(event) => onChange({ policyNo: event.target.value })}
          className="h-12 border-2 text-lg"
          required
        />
        <FieldDescription>It&apos;s on the first page of your policy document.</FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-reg-no`}>Vehicle registration number</FieldLabel>
        <Input
          id={`${idPrefix}-reg-no`}
          name="reg_no"
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="KA-01-AB-1234"
          value={regNo}
          onChange={(event) => onChange({ regNo: event.target.value })}
          className="h-12 border-2 text-lg"
          required
        />
        <FieldDescription>
          Spaces and dashes don&apos;t matter. We match both numbers.
        </FieldDescription>
      </Field>
    </>
  )
}
