import { useState } from 'react'

import { localIsoTime } from '@/shared/lib/today'

import type { Scene } from './scene'

const LOCATION_TIMEOUT_MS = 10_000

type SceneState =
  | { status: 'idle' | 'locating'; scene: null }
  /** `withoutPlace`: the time is saved, but the phone didn't share where it is. */
  | { status: 'saved' | 'withoutPlace'; scene: Scene }

function locate(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('This device has no location.'))
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: LOCATION_TIMEOUT_MS,
    })
  })
}

/**
 * Record the time and place of the accident. The time is taken when the customer asks, not when
 * the phone finds itself, and is kept even if the location is refused or can't be found.
 */
export function useScene(onSaved: (scene: Scene) => void) {
  const [state, setState] = useState<SceneState>({ status: 'idle', scene: null })

  const record = async () => {
    const recordedAt = localIsoTime()
    setState({ status: 'locating', scene: null })
    let place: Scene['place'] = null
    try {
      const { coords } = await locate()
      place = {
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracyM: coords.accuracy,
      }
    } catch {
      // Refused or unavailable: the time alone is still worth keeping, and the page says so.
    }
    const scene = { recordedAt, place }
    setState({ status: place ? 'saved' : 'withoutPlace', scene })
    onSaved(scene)
  }

  return { ...state, record }
}
