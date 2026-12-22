import { useState } from 'react'
import { useNavigate } from 'react-router'
import { formatDateTime } from '@claimdesk/shared/format'
import { ArrowRight, CircleCheck, LoaderCircle, MapPin } from 'lucide-react'

import type { ScenePhotos } from '@/features/filing/reopen'
import { readDraft, storeDraft } from '@/features/filing/use-draft'
import type { Session } from '@/features/session/api'
import { localIsoTime } from '@/shared/lib/today'
import { PhotoPicker } from '@/shared/components/PhotoPicker'
import { Button } from '@/shared/ui/button'

import { addSceneToDraft, type Scene } from '../scene'
import { useScene } from '../use-scene'
import { NearbyGarages } from './NearbyGarages'
import { SafetySteps } from './SafetySteps'

/** "I just had an accident": get safe, save the facts that fade first, finish the claim later. */
export function RoadsidePage({ session }: { session: Session }) {
  const { policy } = session
  const navigate = useNavigate()
  const [photos, setPhotos] = useState<File[]>([])
  const [garageId, setGarageId] = useState<string | null>(null)
  const save = (scene: Scene) =>
    storeDraft(policy.policy_no, addSceneToDraft(readDraft(policy.policy_no), scene, garageId))
  const { status, scene, record } = useScene(save)

  const continueToClaim = () => {
    save(scene ?? { recordedAt: localIsoTime(), place: null })
    const state: ScenePhotos = { scenePhotos: photos }
    navigate('/claims/new', { state })
  }

  return (
    <div className="roadside">
      <h1 className="filing-title">You’ve had an accident</h1>
      <p className="text-graphite mt-3">Take your time. The claim itself can wait until later.</p>
      <SafetySteps />

      <section aria-labelledby="scene-title" className="roadside-step">
        <h2 id="scene-title" className="roadside-step-title">
          Save the time and place
        </h2>
        <p className="roadside-step-detail">
          One tap writes them into your claim, so you don’t have to remember. They stay on this
          phone until you send the claim.
        </p>
        <div role="status">
          {scene ? (
            <p className="roadside-saved">
              <CircleCheck aria-hidden="true" />
              <span>
                Saved {formatDateTime(scene.recordedAt)}
                {status === 'saved'
                  ? ', with your location.'
                  : '. Your phone didn’t share its location, so describe the place when you file.'}
              </span>
            </p>
          ) : null}
        </div>
        <Button
          size="lg"
          variant="outline"
          className="mt-4"
          disabled={status === 'locating'}
          onClick={() => void record()}
        >
          {status === 'locating' ? (
            <LoaderCircle aria-hidden="true" className="animate-spin" />
          ) : (
            <MapPin aria-hidden="true" />
          )}
          {status === 'locating'
            ? 'Finding where you are…'
            : scene
              ? 'Save it again'
              : 'Save time and place'}
        </Button>
      </section>

      <section aria-labelledby="scene-photos-title" className="roadside-step">
        <h2 id="scene-photos-title" className="roadside-step-title">
          Take photos while you’re here
        </h2>
        <p className="roadside-step-detail mb-4">
          Each damaged part up close, the whole car, the road, and the other vehicle’s number plate.
          Keep this page open until you continue: photos can’t be kept if it closes.
        </p>
        <PhotoPicker photos={photos} onChange={setPhotos} />
      </section>

      <NearbyGarages
        place={scene?.place ?? null}
        homeCity={policy.city}
        garageId={garageId}
        onChoose={setGarageId}
      />

      <Button size="lg" className="mt-8 w-full sm:w-auto" onClick={continueToClaim}>
        Continue to my claim
        <ArrowRight aria-hidden="true" />
      </Button>
    </div>
  )
}
