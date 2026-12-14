import { documentLabel } from '@claimdesk/shared/format'

import { Checkbox } from '@/shared/ui/checkbox'
import { Label } from '@/shared/ui/label'
import { PhotoPicker } from '@/shared/components/PhotoPicker'

import type { ClaimDraft } from '../draft'

type Props = {
  draft: ClaimDraft
  update: (changes: Partial<ClaimDraft>) => void
  required: string[]
  photos: File[]
  onPhotosChange: (photos: File[]) => void
}

/** Tick what you have now; anything missing can be added later from the claim page. */
export function DocumentsStep({ draft, update, required, photos, onPhotosChange }: Props) {
  const paperDocs = required.filter((doc) => doc !== 'PHOTOS')
  const toggle = (doc: string, checked: boolean) =>
    update({
      documents: checked
        ? [...new Set([...draft.documents, doc])]
        : draft.documents.filter((d) => d !== doc),
    })

  return (
    <div className="space-y-8">
      <fieldset>
        <legend className="text-lg font-extrabold">Which of these do you have ready?</legend>
        <p className="text-graphite text-sm">
          Missing some? File anyway. We'll tell you exactly what's left and remind you.
        </p>
        <div className="divide-hairline border-ink mt-3 divide-y border-y-2">
          {paperDocs.map((doc) => (
            <Label
              key={doc}
              htmlFor={`doc-${doc}`}
              className="flex cursor-pointer items-center gap-3 py-4 text-base font-semibold"
            >
              <Checkbox
                id={`doc-${doc}`}
                className="border-ink size-5 border-2"
                checked={draft.documents.includes(doc)}
                onCheckedChange={(checked) => toggle(doc, checked === true)}
              />
              {documentLabel(doc)}
            </Label>
          ))}
        </div>
      </fieldset>
      {required.includes('PHOTOS') ? (
        <section aria-labelledby="photos-title">
          <h3 id="photos-title" className="text-lg font-extrabold">
            Damage photos
          </h3>
          <p className="text-graphite mb-3 text-sm">
            One close-up of each damaged part and one of the whole car. Good photos are the fastest
            way to an approval.
          </p>
          <PhotoPicker photos={photos} onChange={onPhotosChange} />
        </section>
      ) : null}
    </div>
  )
}
