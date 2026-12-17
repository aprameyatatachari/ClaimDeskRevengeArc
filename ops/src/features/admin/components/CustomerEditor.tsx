import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/shared/ui/button'
import { Separator } from '@/shared/ui/separator'

import {
  adminKeys,
  deleteCustomer,
  linkPolicy,
  unlinkPolicy,
  updateCustomer,
  type AdminCustomer,
  type CustomerChanges,
} from '../api'
import { isEmail, MIN_PASSWORD_LENGTH, parsePolicyNumbers } from '../customer-form'
import { AdminPanel } from './AdminPanel'
import { ConfirmButton } from './ConfirmButton'
import { FormAlert } from './FormAlert'
import { TextField } from './TextField'

type Props = { customer: AdminCustomer; onDeleted: () => void }

/** Edit one account: details, on or off, password reset, policies, or delete it. */
export function CustomerEditor({ customer, onDeleted }: Props) {
  const [fullName, setFullName] = useState(customer.full_name)
  const [email, setEmail] = useState(customer.email)
  const [password, setPassword] = useState('')
  const [policyNo, setPolicyNo] = useState('')
  const queryClient = useQueryClient()
  const refresh = () => void queryClient.invalidateQueries({ queryKey: adminKeys.all })

  const change = useMutation({
    mutationFn: ({ changes }: { changes: CustomerChanges; done: string }) =>
      updateCustomer(customer.user_id, changes),
    onSuccess: (_, { done }) => {
      refresh()
      setPassword('')
      toast.success(done)
    },
  })
  const policies = useMutation({
    mutationFn: ({ number, add }: { number: string; add: boolean }) =>
      add ? linkPolicy(customer.user_id, number) : unlinkPolicy(customer.user_id, number),
    onSuccess: (_, { number, add }) => {
      refresh()
      setPolicyNo('')
      toast.success(add ? `${number} added to the account.` : `${number} taken off the account.`)
    },
  })
  const remove = useMutation({
    mutationFn: () => deleteCustomer(customer.user_id),
    onSuccess: () => {
      refresh()
      toast.success(`${customer.email}'s account was deleted.`)
      onDeleted()
    },
  })

  const detailsChanged = fullName.trim() !== customer.full_name || email.trim() !== customer.email
  const detailsValid = fullName.trim() !== '' && isEmail(email)
  const [typedPolicy] = parsePolicyNumbers(policyNo)
  const errors = [change.error, policies.error, remove.error].flatMap((error) =>
    error ? [error.message] : [],
  )

  return (
    <AdminPanel title={customer.email}>
      <p className="text-sm">
        <span className="font-semibold">{customer.is_active ? 'Active' : 'Switched off'}</span>
        {customer.is_locked ? ' · locked after too many wrong passwords' : ''}
      </p>
      <TextField id="edit-name" label="Full name" value={fullName} onValueChange={setFullName} />
      <TextField
        id="edit-email"
        label="Email"
        type="email"
        value={email}
        onValueChange={setEmail}
      />
      <Button
        variant="outline"
        className="border-ink h-9 w-full"
        disabled={!detailsChanged || !detailsValid || change.isPending}
        onClick={() =>
          change.mutate({
            changes: { full_name: fullName.trim(), email: email.trim() },
            done: 'Details saved.',
          })
        }
      >
        Save details
      </Button>
      <Separator className="bg-ink/30" />
      <TextField
        id="edit-password"
        label="New password"
        type="password"
        autoComplete="new-password"
        value={password}
        onValueChange={setPassword}
      />
      <Button
        variant="outline"
        className="border-ink h-9 w-full"
        disabled={password.length < MIN_PASSWORD_LENGTH || change.isPending}
        onClick={() =>
          change.mutate({ changes: { password }, done: 'Password reset. The account is unlocked.' })
        }
      >
        Reset password
      </Button>
      <Separator className="bg-ink/30" />
      <h3 className="text-sm font-semibold">Policies</h3>
      <ul className="space-y-1">
        {customer.policy_nos.map((number) => (
          <li key={number} className="flex items-center justify-between text-sm">
            <span className="tabular font-semibold">{number}</span>
            {customer.policy_nos.length > 1 ? (
              <button
                type="button"
                aria-label={`Take ${number} off the account`}
                className="text-graphite hover:text-ink"
                disabled={policies.isPending}
                onClick={() => policies.mutate({ number, add: false })}
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <TextField
            id="edit-link-policy"
            label="Add a policy"
            placeholder="MP-1001"
            value={policyNo}
            onValueChange={setPolicyNo}
          />
        </div>
        <Button
          variant="outline"
          className="border-ink h-9"
          disabled={!typedPolicy || policies.isPending}
          onClick={() => typedPolicy && policies.mutate({ number: typedPolicy, add: true })}
        >
          Add
        </Button>
      </div>
      <FormAlert messages={errors} />
      <Separator className="bg-ink/30" />
      <div className="flex gap-2">
        <Button
          variant="outline"
          className="border-ink h-9 flex-1"
          disabled={change.isPending}
          onClick={() =>
            change.mutate({
              changes: { is_active: !customer.is_active },
              done: customer.is_active ? 'Account switched off.' : 'Account switched on.',
            })
          }
        >
          {customer.is_active ? 'Switch off' : 'Switch on'}
        </Button>
        <ConfirmButton
          label="Delete"
          title={`Delete ${customer.email}?`}
          description="The account goes for good. Its policies and claims stay and can go on another account."
          confirmLabel="Delete account"
          disabled={remove.isPending}
          onConfirm={() => remove.mutate()}
        />
      </div>
    </AdminPanel>
  )
}
