import { useState } from 'react'
import { useNavigate } from 'react-router'
import { ArrowRight } from 'lucide-react'

import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'

/** Carry the two policy identifiers into the existing verified registration flow. */
export function PolicyEntry() {
  const navigate = useNavigate()
  const [policyNo, setPolicyNo] = useState('')
  const [regNo, setRegNo] = useState('')
  return (
    <form
      className="policy-entry"
      onSubmit={(event) => {
        event.preventDefault()
        navigate('/sign-in?tab=register', {
          state: { policyNo: policyNo.trim(), regNo: regNo.trim() },
        })
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="entry-policy">Policy number</Label>
          <Input
            id="entry-policy"
            placeholder="MP-1001"
            required
            pattern=".*\S.*"
            value={policyNo}
            onChange={(event) => setPolicyNo(event.target.value)}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="entry-registration">Vehicle registration</Label>
          <Input
            id="entry-registration"
            placeholder="KA-01-AB-1234"
            required
            pattern=".*\S.*"
            value={regNo}
            onChange={(event) => setRegNo(event.target.value)}
          />
        </div>
      </div>
      <Button type="submit" className="mt-4 w-full sm:w-auto">
        Create your account <ArrowRight aria-hidden="true" />
      </Button>
    </form>
  )
}
