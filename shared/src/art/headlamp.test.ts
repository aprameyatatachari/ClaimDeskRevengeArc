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

  it('matches the housing, amber marker and reflector bowls the live light uses', () => {
    for (const markup of Object.values(CROPS)) {
      expect(markup).toContain(`d="${HEADLAMP.housing}"`)
      expect(markup).toContain(`d="${HEADLAMP.amberInsert}"`)
      for (const bowl of Object.values(HEADLAMP.bowls)) {
        expect(markup).toContain(`cx="${bowl.x}" cy="${bowl.y}" r="${bowl.outer}"`)
        expect(markup).toContain(`cx="${bowl.x}" cy="${bowl.y}" r="${bowl.inner}"`)
      }
    }
  })

  it('matches the first flute drawn into the lens', () => {
    const { from, top, bottom, bend } = HEADLAMP.flutes
    const firstFlute = `M${from} ${top}C${from + bend[0]} 380 ${from + bend[1]} 610 ${from + bend[2]} ${bottom}`
    expect(art('headlamp-desktop.svg')).toContain(firstFlute)
  })

  it('starts and ends the ridge at its anchor points', () => {
    expect(ridgePoint(0)).toEqual(HEADLAMP.ridge.start)
    expect(ridgePoint(1)).toEqual(HEADLAMP.ridge.end)
  })
})
