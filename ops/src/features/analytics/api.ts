import { apiFetch } from '@claimdesk/shared/http'

import type { Analytics } from './types'

export function fetchAnalytics(): Promise<Analytics> {
  return apiFetch('/api/ops/analytics')
}
