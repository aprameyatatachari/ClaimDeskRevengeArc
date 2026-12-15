/** Shortest password the server accepts; matches MIN_PASSWORD_LENGTH in the backend. */
export const MIN_PASSWORD_LENGTH = 10

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

/** Policy numbers typed as a list, e.g. "mp-1001, MP-1002". Blank entries and repeats drop out. */
export function parsePolicyNumbers(text: string): string[] {
  const numbers = text
    .split(/[\s,]+/)
    .map((part) => part.trim().toUpperCase())
    .filter(Boolean)
  return [...new Set(numbers)]
}

export type NewCustomerForm = {
  fullName: string
  email: string
  password: string
  policies: string
}

/** Everything wrong with a new account, in field order. Empty when it can be saved. */
export function newCustomerProblems(form: NewCustomerForm): string[] {
  const problems: string[] = []
  if (!form.fullName.trim()) problems.push('Enter the customer’s name.')
  if (!EMAIL_PATTERN.test(form.email.trim())) problems.push('Enter a valid email address.')
  if (form.password.length < MIN_PASSWORD_LENGTH)
    problems.push(`The starting password needs at least ${MIN_PASSWORD_LENGTH} characters.`)
  if (parsePolicyNumbers(form.policies).length === 0)
    problems.push('Add at least one policy number.')
  return problems
}

/** True when an email looks complete enough to send to the server. */
export const isEmail = (value: string) => EMAIL_PATTERN.test(value.trim())
