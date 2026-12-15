import { useState, type FormEvent } from 'react'
import { LoaderCircle, Plus } from 'lucide-react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'

import { Button } from '@/shared/ui/button'
import { FieldError } from '@/shared/ui/field'

import { useAddPolicy } from '../use-session'
import { PolicyFields } from './PolicyFields'

/** Add another vehicle's policy to this account, proving it with both numbers. */
export function AddPolicyForm() {
  const [numbers, setNumbers] = useState({ policyNo: '', regNo: '' })
  const addPolicy = useAddPolicy()
  const navigate = useNavigate()

  const submit = (event: FormEvent) => {
    event.preventDefault()
    addPolicy.mutate(numbers, {
      onSuccess: (session) => {
        toast.success(`Added ${session.policy.vehicle.make_model}. You're now looking at it.`)
        void navigate('/')
      },
    })
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <PolicyFields
        idPrefix="add"
        policyNo={numbers.policyNo}
        regNo={numbers.regNo}
        onChange={(changes) => setNumbers((current) => ({ ...current, ...changes }))}
      />
      {addPolicy.isError ? <FieldError>{addPolicy.error.message}</FieldError> : null}
      <Button
        type="submit"
        className="h-11 font-bold"
        disabled={addPolicy.isPending || !numbers.policyNo.trim() || !numbers.regNo.trim()}
      >
        {addPolicy.isPending ? (
          <LoaderCircle aria-hidden="true" className="animate-spin" />
        ) : (
          <Plus aria-hidden="true" />
        )}
        Add policy
      </Button>
    </form>
  )
}
