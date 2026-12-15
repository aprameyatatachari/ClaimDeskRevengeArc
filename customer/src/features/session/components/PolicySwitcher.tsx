import { useNavigate } from 'react-router'
import { toast } from 'sonner'

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'

import type { Session } from '../api'
import { useSwitchPolicy } from '../use-session'

/** Which of the account's vehicles the app is showing. Hidden with only one policy. */
export function PolicySwitcher({ session }: { session: Session }) {
  const switchPolicy = useSwitchPolicy()
  const navigate = useNavigate()
  if (session.policies.length < 2)
    return <span className="text-muted-foreground text-sm">{session.policy.vehicle.reg_no}</span>

  return (
    <Select
      value={session.policy.policy_no}
      onValueChange={(policyNo) =>
        switchPolicy.mutate(policyNo, {
          onSuccess: () => void navigate('/'),
          onError: (error) => toast.error(error.message),
        })
      }
      disabled={switchPolicy.isPending}
    >
      <SelectTrigger aria-label="Vehicle" className="h-9 max-w-56 border-2" size="sm">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {session.policies.map((policy) => (
          <SelectItem key={policy.policy_no} value={policy.policy_no}>
            {policy.make_model} · {policy.reg_no}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
