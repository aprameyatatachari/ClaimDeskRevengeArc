import { minutesLeftToTakeBack } from './take-back'

const NOW = new Date('2026-12-12T10:00:00')

describe('minutesLeftToTakeBack', () => {
  it('rounds a part minute up so the last minute still shows', () => {
    expect(minutesLeftToTakeBack('2026-12-12T10:09:30', NOW)).toBe(10)
  })

  it('counts whole minutes', () => {
    expect(minutesLeftToTakeBack('2026-12-12T10:01:00', NOW)).toBe(1)
  })

  it('is zero once the window has closed', () => {
    expect(minutesLeftToTakeBack('2026-12-12T10:00:00', NOW)).toBe(0)
    expect(minutesLeftToTakeBack('2026-12-12T09:55:00', NOW)).toBe(0)
  })
})
