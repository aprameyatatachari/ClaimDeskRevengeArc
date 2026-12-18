import type { CSSProperties } from 'react'

import { StatusMarker } from '@claimdesk/shared/desk/StatusMarker'
import { customerStatusTone } from '@claimdesk/shared/status-tone'

import type { CustomerStatusKey } from '../types'

type Props = {
  status: CustomerStatusKey
  label: string
  size?: 'sm' | 'lg'
  style?: CSSProperties
}

/** A customer claim status as tone, icon and the API's own words. */
export function ClaimStatus({ status, label, size, style }: Props) {
  return <StatusMarker tone={customerStatusTone(status)} label={label} size={size} style={style} />
}
