import type { CSSProperties } from 'react'
import type { ClaimStatus } from '@claimdesk/shared/api-types'
import { StatusMarker } from '@claimdesk/shared/desk/StatusMarker'
import { staffStatusTone } from '@claimdesk/shared/status-tone'

type Props = { status: ClaimStatus; className?: string; style?: CSSProperties }

/**
 * The status by its exact rules name, so ops and the rulebook always match. Colour, icon and
 * the tone word all say whether a person must act (attention), it waits on someone else
 * (neutral), it was decided in the customer's favour (approval) or against it (error).
 */
export function StatusTag({ status, className, style }: Props) {
  return (
    <StatusMarker
      tone={staffStatusTone(status)}
      label={status}
      size="sm"
      className={className}
      style={style}
    />
  )
}
