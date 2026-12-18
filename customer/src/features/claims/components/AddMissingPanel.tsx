import { useRef, useState } from 'react'
import { documentLabel } from '@claimdesk/shared/format'
import { Check, LoaderCircle, RotateCw, Upload } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/shared/ui/button'
import { Checkbox } from '@/shared/ui/checkbox'
import { Label } from '@/shared/ui/label'
import { MAX_PHOTO_BYTES, PhotoPicker } from '@/shared/components/PhotoPicker'
import { gsap, MOTION_OK, useGSAP } from '@/shared/lib/motion'

import type { ClaimDetail } from '../types'
import { useClaimActions } from '../use-claim'

const CHECK_IN_MS = 160

/**
 * Send what's still missing. Paper documents are declared as sent; photos are actually
 * uploaded. The two are kept apart because they are not the same thing.
 */
export function AddMissingPanel({ claim }: { claim: ClaimDetail }) {
  const actions = useClaimActions(claim.claim_id)
  const [ticked, setTicked] = useState<string[]>([])
  const [photos, setPhotos] = useState<File[]>([])
  const [confirmedAt, setConfirmedAt] = useState<number | null>(null)
  const panel = useRef<HTMLElement>(null)
  const paperMissing = claim.documents.missing.filter((doc) => doc !== 'PHOTOS')
  const photosWanted = claim.documents.missing.includes('PHOTOS')
  const busy = actions.addDocuments.isPending || actions.uploadPhotos.isPending
  const tooBig = photos.some((photo) => photo.size > MAX_PHOTO_BYTES)
  const error = actions.uploadPhotos.error ?? actions.addDocuments.error

  // The check arrives only once the server has confirmed what was sent.
  useGSAP(
    () => {
      if (confirmedAt === null) return
      const media = gsap.matchMedia()
      media.add(MOTION_OK, () => {
        gsap.fromTo(
          '[data-confirm-check]',
          { scale: 0.9, opacity: 0 },
          { scale: 1, opacity: 1, duration: CHECK_IN_MS / 1000, ease: 'power2.out' },
        )
      })
      return () => media.revert()
    },
    { scope: panel, dependencies: [confirmedAt], revertOnUpdate: true },
  )

  const send = async () => {
    setConfirmedAt(null)
    try {
      if (photos.length > 0) {
        await actions.uploadPhotos.mutateAsync(photos)
        setPhotos([])
      }
      if (ticked.length > 0) await actions.addDocuments.mutateAsync(ticked)
      setTicked([])
      setConfirmedAt(Date.now())
      toast.success('Thanks, we have them.')
    } catch {
      // The error shows below with Retry; the picked files stay so nothing is lost.
    }
  }

  return (
    <section ref={panel} aria-labelledby="missing-title" className="task-panel">
      <h2 id="missing-title" tabIndex={-1} className="task-title">
        Send what we still need
      </h2>
      {paperMissing.length > 0 ? (
        <div className="mt-4">
          <p className="task-label">Paper documents you have sent us</p>
          <div className="task-checks">
            {paperMissing.map((doc) => (
              <Label key={doc} htmlFor={`add-${doc}`} className="task-check">
                <Checkbox
                  id={`add-${doc}`}
                  checked={ticked.includes(doc)}
                  onCheckedChange={(checked) =>
                    setTicked(checked === true ? [...ticked, doc] : ticked.filter((d) => d !== doc))
                  }
                />
                I’ve sent my {documentLabel(doc).toLowerCase()}
              </Label>
            ))}
          </div>
        </div>
      ) : null}
      {photosWanted ? (
        <div className="mt-5">
          <p className="task-label">Damage photos to upload</p>
          <PhotoPicker
            photos={photos}
            onChange={setPhotos}
            status={
              actions.uploadPhotos.isPending
                ? 'Uploading'
                : actions.uploadPhotos.isError
                  ? 'Upload failed'
                  : 'Selected on device'
            }
          />
        </div>
      ) : null}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button
          disabled={busy || tooBig || (ticked.length === 0 && photos.length === 0)}
          onClick={() => void send()}
        >
          {busy ? (
            <LoaderCircle aria-hidden="true" className="animate-spin" />
          ) : error ? (
            <RotateCw aria-hidden="true" />
          ) : (
            <Upload aria-hidden="true" />
          )}
          {busy ? 'Sending…' : error ? 'Retry' : 'Send'}
        </Button>
        {confirmedAt !== null && !busy ? (
          <p role="status" className="task-confirmed">
            <span data-confirm-check className="task-confirmed-check">
              <Check aria-hidden="true" />
            </span>
            Received. Thank you.
          </p>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="field-error mt-3">
          {error.message} Nothing you picked was lost; you can retry.
        </p>
      ) : null}
    </section>
  )
}
