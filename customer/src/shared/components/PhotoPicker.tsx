import { useEffect, useMemo, useRef } from 'react'
import { Camera, X } from 'lucide-react'

import { Button } from '@/shared/ui/button'

export const MAX_PHOTOS = 10
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024
const ACCEPTED = 'image/jpeg,image/png,image/webp'

type Props = { photos: File[]; onChange: (photos: File[]) => void; error?: string | null }

/** Take or choose damage photos, with previews. Rejects files the server would refuse. */
export function PhotoPicker({ photos, onChange, error }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const previews = useMemo(() => photos.map((photo) => URL.createObjectURL(photo)), [photos])
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews])

  const tooBig = photos.filter((photo) => photo.size > MAX_PHOTO_BYTES)

  return (
    <div>
      <input
        ref={input}
        type="file"
        accept={ACCEPTED}
        multiple
        capture="environment"
        className="sr-only"
        aria-label="Add damage photos"
        onChange={(event) => {
          const added = Array.from(event.target.files ?? [])
          onChange([...photos, ...added].slice(0, MAX_PHOTOS))
          event.target.value = ''
        }}
      />
      {photos.length > 0 ? (
        <ul className="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
          {photos.map((photo, index) => (
            <li
              key={`${photo.name}-${index}`}
              className="border-ink relative aspect-square border-2"
            >
              <img
                src={previews[index]}
                alt={`Photo ${index + 1}: ${photo.name}`}
                className="size-full object-cover"
              />
              <button
                type="button"
                aria-label={`Remove photo ${index + 1}`}
                onClick={() => onChange(photos.filter((_, i) => i !== index))}
                className="bg-ink text-paper absolute top-1 right-1 grid size-7 place-items-center"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <Button
        type="button"
        variant="outline"
        className="border-ink h-12 w-full border-2 border-dashed text-base font-bold sm:w-auto"
        disabled={photos.length >= MAX_PHOTOS}
        onClick={() => input.current?.click()}
      >
        <Camera aria-hidden="true" />
        {photos.length === 0 ? 'Add damage photos' : `Add more (${photos.length}/${MAX_PHOTOS})`}
      </Button>
      <p className="text-graphite mt-2 text-xs">JPEG, PNG or WebP, up to 5 MB each.</p>
      {tooBig.length > 0 ? (
        <p role="alert" className="text-alarm mt-2 text-sm font-semibold">
          {tooBig.map((photo) => photo.name).join(', ')} {tooBig.length === 1 ? 'is' : 'are'} over 5
          MB. Remove {tooBig.length === 1 ? 'it' : 'them'} or take a smaller photo.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-alarm mt-2 text-sm font-semibold">
          {error}
        </p>
      ) : null}
    </div>
  )
}
