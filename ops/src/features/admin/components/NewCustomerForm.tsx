import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { LoaderCircle } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/shared/ui/button'

import { adminKeys, createCustomer } from '../api'
import {
  newCustomerProblems,
  parsePolicyNumbers,
  type NewCustomerForm as Form,
} from '../customer-form'
import { AdminPanel } from './AdminPanel'
import { FormAlert } from './FormAlert'
import { TextField } from './TextField'

const EMPTY: Form = { fullName: '', email: '', password: '', policies: '' }

/** Open an account for a customer with a starting password and their policies. */
export function NewCustomerForm({ onCreated }: { onCreated: (userId: string) => void }) {
  const [form, setForm] = useState<Form>(EMPTY)
  const [showProblems, setShowProblems] = useState(false)
  const queryClient = useQueryClient()
  const problems = newCustomerProblems(form)
  const update = (changes: Partial<Form>) => setForm((current) => ({ ...current, ...changes }))

  const save = useMutation({
    mutationFn: () =>
      createCustomer({
        full_name: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
        policy_nos: parsePolicyNumbers(form.policies),
      }),
    onSuccess: (customer) => {
      void queryClient.invalidateQueries({ queryKey: adminKeys.all })
      toast.success(`Account opened for ${customer.email}.`)
      onCreated(customer.user_id)
    },
  })
  const submit = () => {
    if (problems.length > 0) return setShowProblems(true)
    save.mutate()
  }

  return (
    <AdminPanel title="Open a customer account">
      <TextField
        id="customer-name"
        label="Full name"
        value={form.fullName}
        onValueChange={(fullName) => update({ fullName })}
      />
      <TextField
        id="customer-email"
        label="Email"
        type="email"
        autoComplete="off"
        value={form.email}
        onValueChange={(email) => update({ email })}
      />
      <TextField
        id="customer-password"
        label="Starting password"
        type="password"
        autoComplete="new-password"
        value={form.password}
        onValueChange={(password) => update({ password })}
      />
      <TextField
        id="customer-policies"
        label="Policy numbers"
        placeholder="MP-1001, MP-1002"
        value={form.policies}
        onValueChange={(policies) => update({ policies })}
      />
      <p className="text-graphite text-sm">
        Give the customer their password yourself. They can sign in to the customer app straight
        away.
      </p>
      <FormAlert messages={showProblems ? problems : []} />
      <FormAlert messages={save.error ? [save.error.message] : []} />
      <Button className="h-9 w-full font-semibold" disabled={save.isPending} onClick={submit}>
        {save.isPending ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : null}
        Open account
      </Button>
    </AdminPanel>
  )
}
