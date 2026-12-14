import { afterEach, describe, expect, it, vi } from 'vitest'

import { ApiError, apiFetch } from './http'

function respond(status: number, body: unknown) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })))
}

afterEach(() => vi.unstubAllGlobals())

describe('apiFetch', () => {
  it('returns the parsed body on success', async () => {
    respond(200, { ok: true })
    await expect(apiFetch('/api/health')).resolves.toEqual({ ok: true })
  })

  it("uses the server's message for domain errors", async () => {
    respond(404, { detail: 'No claim CL-9999 on this policy.' })
    await expect(apiFetch('/api/x')).rejects.toEqual(
      new ApiError(404, 'No claim CL-9999 on this policy.'),
    )
  })

  it('names the field for validation errors', async () => {
    respond(422, {
      detail: [{ loc: ['body', 'incident_date'], msg: 'Input should be a valid date' }],
    })
    await expect(apiFetch('/api/x')).rejects.toThrow('incident_date: Input should be a valid date')
  })

  it('explains a network failure in plain words', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(apiFetch('/api/x')).rejects.toMatchObject({ status: 0 })
  })
})
