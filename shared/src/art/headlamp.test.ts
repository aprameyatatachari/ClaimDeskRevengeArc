import { describe, expect, it } from 'vitest'

import desktopMarkup from './headlamp-desktop.svg?raw'
import phoneMarkup from './headlamp-phone.svg?raw'
import { HEADLAMP, ridgePathData, ridgePoint } from './headlamp'

const CROPS: Record<string, string> = {
  'headlamp-desktop.svg': desktopMarkup,
  'headlamp-phone.svg': phoneMarkup,
}
const art = (name: string) => CROPS[name]

describe('headlamp geometry', () => {
  it('matches the ridge drawn into both crops', () => {
    expect(art('headlamp-desktop.svg')).toContain(`d="${ridgePathData()}"`)
    expect(art('headlamp-phone.svg')).toContain(`d="${ridgePathData()}"`)
  })

  it('declares intrinsic sizes that match each crop', () => {
    expect(art('headlamp-desktop.svg')).toContain(
      `width="${HEADLAMP.desktop.width}" height="${HEADLAMP.desktop.height}"`,
    )
    expect(art('headlamp-phone.svg')).toContain(
      `width="${HEADLAMP.phone.width}" height="${HEADLAMP.phone.height}"`,
    )
  })

  it('starts and ends the ridge at its anchor points', () => {
    expect(ridgePoint(0)).toEqual(HEADLAMP.ridge.start)
    expect(ridgePoint(1)).toEqual(HEADLAMP.ridge.end)
  })
})
