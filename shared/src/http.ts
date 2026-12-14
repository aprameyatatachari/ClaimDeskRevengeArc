/** A small fetch wrapper that turns API errors into readable messages. */

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

type ValidationIssue = { loc?: (string | number)[]; msg?: string }

function readableDetail(detail: unknown): string {
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0] as ValidationIssue
    const field = first.loc?.filter((part) => part !== 'body').join(' → ')
    return field
      ? `${field}: ${first.msg ?? 'is not valid'}`
      : (first.msg ?? 'Something is not valid.')
  }
  return 'Something went wrong. Please try again.'
}

/** Fetch JSON from the API. Throws ApiError with the server's message on failure. */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isForm = init.body instanceof FormData
  let response: Response
  try {
    response = await fetch(path, {
      credentials: 'same-origin',
      ...init,
      headers: isForm ? init.headers : { 'Content-Type': 'application/json', ...init.headers },
    })
  } catch {
    throw new ApiError(
      0,
      "We can't reach ClaimDesk right now. Check your connection and try again.",
    )
  }
  if (response.status === 204) return undefined as T
  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const detail = body && typeof body === 'object' ? (body as { detail?: unknown }).detail : null
    throw new ApiError(response.status, readableDetail(detail))
  }
  return body as T
}
