import { apiFetch } from '@claimdesk/shared/http'

export type SlaRun = {
  now: string
  actions: { claim_id: string; action: string; reason: string }[]
}

export function runSla(): Promise<SlaRun> {
  return apiFetch('/api/admin/run-sla', { method: 'POST', body: JSON.stringify({}) })
}

export function resetDemo(): Promise<{ ok: boolean; claims: number }> {
  return apiFetch('/api/admin/reset', { method: 'POST' })
}
