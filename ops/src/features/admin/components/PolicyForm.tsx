import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { LoaderCircle } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/shared/ui/button'
import { Checkbox } from '@/shared/ui/checkbox'
import { Label } from '@/shared/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'

import { adminKeys, createPolicy, deletePolicy, updatePolicy, type AdminPolicy } from '../api'
import {
  EMPTY_POLICY_FORM,
  formFromPolicy,
  NCB_STEPS,
  policyProblems,
  toPolicyInput,
  type PolicyForm as Form,
} from '../policy-form'
import { AdminPanel } from './AdminPanel'
import { ConfirmButton } from './ConfirmButton'
import { FormAlert } from './FormAlert'
import { TextField } from './TextField'

type Props = { policy: AdminPolicy | null; onDone: () => void }

/** Issue a new policy, or edit or delete the one picked in the table. */
export function PolicyForm({ policy, onDone }: Props) {
  const [form, setForm] = useState<Form>(policy ? formFromPolicy(policy) : EMPTY_POLICY_FORM)
  const [showProblems, setShowProblems] = useState(false)
  const queryClient = useQueryClient()
  const problems = policyProblems(form)
  const update = (changes: Partial<Form>) => setForm((current) => ({ ...current, ...changes }))
  const refresh = () => void queryClient.invalidateQueries({ queryKey: adminKeys.all })

  const save = useMutation({
    mutationFn: () =>
      policy
        ? updatePolicy(policy.policy_no, toPolicyInput(form))
        : createPolicy(toPolicyInput(form)),
    onSuccess: (saved) => {
      refresh()
      toast.success(policy ? `${saved.policy_no} saved.` : `Policy ${saved.policy_no} issued.`)
      onDone()
    },
  })
  const remove = useMutation({
    mutationFn: () => deletePolicy(policy?.policy_no ?? ''),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminKeys.policies })
      toast.success(`${policy?.policy_no} deleted.`)
      onDone()
    },
  })

  const submit = () => {
    if (problems.length > 0) return setShowProblems(true)
    save.mutate()
  }
  const field = (key: keyof Form, label: string, type = 'text') => (
    <TextField
      id={`policy-${key}`}
      label={label}
      type={type}
      value={String(form[key])}
      onValueChange={(value) => update({ [key]: value })}
    />
  )

  return (
    <AdminPanel title={policy ? `Edit ${policy.policy_no}` : 'Issue a policy'}>
      <div className="grid grid-cols-2 gap-3">
        {field('holderFirstName', 'Holder first name')}
        {field('city', 'City')}
        {field('makeModel', 'Make and model')}
        {field('regNo', 'Registration')}
        {field('firstRegistrationDate', 'First registered', 'date')}
        {field('idvInr', 'IDV (₹)')}
        {field('startDate', 'Starts', 'date')}
        {field('endDate', 'Ends', 'date')}
        {field('baseOdPremiumInr', 'OD premium (₹)')}
        <div className="space-y-1.5">
          <Label htmlFor="policy-ncb">No-claim bonus</Label>
          <Select value={form.ncbPercent} onValueChange={(ncbPercent) => update({ ncbPercent })}>
            <SelectTrigger id="policy-ncb" className="border-ink h-9 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {NCB_STEPS.map((step) => (
                <SelectItem key={step} value={String(step)}>
                  {step}%
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Checkbox
          id="policy-zero-dep"
          checked={form.zeroDepAddon}
          onCheckedChange={(checked) => update({ zeroDepAddon: checked === true })}
        />
        <Label htmlFor="policy-zero-dep">Zero depreciation add-on</Label>
      </div>
      {policy && policy.claims > 0 ? (
        <p className="text-graphite text-sm">
          {policy.claims} claim{policy.claims === 1 ? '' : 's'} on this policy. Claims already
          decided keep their decision.
        </p>
      ) : null}
      <FormAlert messages={showProblems ? problems : []} />
      <FormAlert messages={[save.error?.message, remove.error?.message].filter(isText)} />
      <div className="flex gap-2">
        <Button className="h-9 flex-1 font-semibold" disabled={save.isPending} onClick={submit}>
          {save.isPending ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : null}
          {policy ? 'Save changes' : 'Issue policy'}
        </Button>
        {policy ? (
          <ConfirmButton
            label="Delete"
            title={`Delete ${policy.policy_no}?`}
            description="The policy is removed for good. Policies with claims can't be deleted."
            confirmLabel="Delete policy"
            disabled={remove.isPending}
            onConfirm={() => remove.mutate()}
          />
        ) : null}
      </div>
    </AdminPanel>
  )
}

const isText = (value: string | undefined): value is string => Boolean(value)
