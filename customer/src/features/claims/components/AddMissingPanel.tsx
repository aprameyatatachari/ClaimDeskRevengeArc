import { useState } from 'react'
import { documentLabel } from '@claimdesk/shared/format'
import { LoaderCircle, Upload } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/shared/ui/button'
import { Checkbox } from '@/shared/ui/checkbox'
import { Label } from '@/shared/ui/label'
import { MAX_PHOTO_BYTES, PhotoPicker } from '@/shared/components/PhotoPicker'

import type { ClaimDetail } from '../types'
import { useClaimActions } from '../use-claim'

/** Send what's still missing: tick paper documents, upload photos. */
export function AddMissingPanel({ claim }: { claim: ClaimDetail }) {
  const actions = useClaimActions(claim.claim_id)
  const [ticked, setTicked] = useState<string[]>([])
  const [photos, setPhotos] = useState<File[]>([])
  const paperMissing = claim.documents.missing.filter((doc) => doc !== 'PHOTOS')
  const photosWanted = claim.documents.missing.includes('PHOTOS')
  const busy = actions.addDocuments.isPending || actions.uploadPhotos.isPending
  const tooBig = photos.some((photo) => photo.size > MAX_PHOTO_BYTES)

  const send = async () => {
    try {
      if (photos.length > 0) {
        await actions.uploadPhotos.mutateAsync(photos)
        setPhotos([])
      }
      if (ticked.length > 0) await actions.addDocuments.mutateAsync(ticked)
      setPhotos([])
      setTicked([])
      toast.success('Thanks, we have them.')
    } catch {
      // The mutation error is shown below; the picked files stay so the customer can retry.
    }
  }

  const error = actions.uploadPhotos.error ?? actions.addDocuments.error
  return (
    <section aria-labelledby="missing-title" className="border-ink border-2 p-5">
      <h2 id="missing-title" tabIndex={-1} className="text-lg font-black">
        Send what we still need
      </h2>
      {paperMissing.length > 0 ? (
        <div className="divide-hairline border-hairline mt-3 divide-y border-y">
          {paperMissing.map((doc) => (
            <Label
              key={doc}
              htmlFor={`add-${doc}`}
              className="flex cursor-pointer items-center gap-3 py-3 font-semibold"
            >
              <Checkbox
                id={`add-${doc}`}
                className="border-ink size-5 border-2"
                checked={ticked.includes(doc)}
                onCheckedChange={(checked) =>
                  setTicked(checked === true ? [...ticked, doc] : ticked.filter((d) => d !== doc))
                }
              />
              I've sent my {documentLabel(doc).toLowerCase()}
            </Label>
          ))}
        </div>
      ) : null}
      {photosWanted ? (
        <div className="mt-4">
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
      <Button
        className="mt-4 h-11 font-bold"
        disabled={busy || tooBig || (ticked.length === 0 && photos.length === 0)}
        onClick={() => void send()}
      >
        {busy ? (
          <LoaderCircle aria-hidden="true" className="animate-spin" />
        ) : (
          <Upload aria-hidden="true" />
        )}
        Send
      </Button>
      {error ? (
        <p role="alert" className="text-alarm mt-2 text-sm font-semibold">
          {error.message}
        </p>
      ) : null}
    </section>
  )
}
