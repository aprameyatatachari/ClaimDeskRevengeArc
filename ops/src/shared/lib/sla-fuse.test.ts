import { describe, expect, it } from 'vitest'

import { fuseBurnt } from './sla-fuse'

const NOW = new Date('2026-12-12T10:00:00Z')
const inHours = (hours: number) => new Date(NOW.getTime() + hours * 3_600_000).toISOString()

describe('fuseBurnt', () => {
  it('has no fuse when the status runs no clock', () => {
    expect(fuseBurnt({ state: 'none', hours_in_status: 3, deadline: null }, NOW)).toBeNull()
  })

  it('is fully burnt once the claim has breached', () => {
    expect(fuseBurnt({ state: 'breached', hours_in_status: 80, deadline: inHours(-8) }, NOW)).toBe(
      1,
    )
  })

  it('burns in proportion to the time spent out of the whole window', () => {
    expect(fuseBurnt({ state: 'ok', hours_in_status: 12, deadline: inHours(36) }, NOW)).toBe(0.25)
  })

  it('is fully burnt when the deadline has passed before the state caught up', () => {
    expect(fuseBurnt({ state: 'due_soon', hours_in_status: 50, deadline: inHours(-1) }, NOW)).toBe(
      1,
    )
  })

  it('starts unburnt for a claim that has only just arrived', () => {
    expect(fuseBurnt({ state: 'ok', hours_in_status: 0, deadline: inHours(48) }, NOW)).toBe(0)
  })

  it('has no fuse when the clock has no deadline', () => {
    expect(fuseBurnt({ state: 'ok', hours_in_status: 2, deadline: null }, NOW)).toBeNull()
  })
})
