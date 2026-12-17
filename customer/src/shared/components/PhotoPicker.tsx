import { useState, useRef } from 'react'
import { LocalPhoto } from './LocalPhoto'
import { Camera, X } from 'lucide-react'

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogCancel,
  AlertDialogDescription,
} from '@/shared/ui/alert-dialog'
import { Button } from '@/shared/ui/button'

export const MAX_PHOTOS = 10
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024
const ACCEPTED = 'image/jpeg,image/png,image/webp'

type Props = {
  photos: File[]
  onChange: (photos: File[]) => void
  error?: string | null
  status?: 'Selected on device' | 'Uploading' | 'Upload failed'
}

/** Take or choose damage photos, with previews. Rejects files the server would refuse. */
export function PhotoPicker({ photos, onChange, error, status = 'Selected on device' }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [active, setActive] = useState<number | null>(null)
  const opener = useRef<HTMLButtonElement | null>(null)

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
        <ul aria-label="Selected photos" className="mb-3 flex gap-2 overflow-x-auto py-2">
          {photos.map((photo, index) => (
            <li
              key={`${photo.name}-${index}`}
              className="border-hairline bg-field relative w-32 shrink-0 rounded-md border p-1.5"
            >
              <button
                type="button"
                aria-label={`Open photo ${index + 1}`}
                className="block aspect-square w-full"
                onClick={(event) => {
                  opener.current = event.currentTarget
                  setActive(index)
                }}
              >
                <LocalPhoto file={photo} className="size-full object-cover" />
              </button>
              <p className="mt-1 text-xs font-bold">{status}</p>
              <button
                type="button"
                aria-label={`Remove photo ${index + 1}`}
                onClick={() => onChange(photos.filter((_, i) => i !== index))}
                className="bg-ink text-paper absolute top-1 right-1 grid size-7 place-items-center rounded-md"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {active !== null && photos[active] ? (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (!open) setActive(null)
          }}
        >
          <AlertDialogContent
            className="max-h-[92dvh] sm:max-w-4xl"
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              opener.current?.focus()
            }}
          >
            <AlertDialogTitle>
              Photo {active + 1} of {photos.length}
            </AlertDialogTitle>
            <AlertDialogDescription className="break-all">
              {photos[active].name} · {status}
            </AlertDialogDescription>
            <LocalPhoto
              className="mx-auto max-h-[62dvh] max-w-full object-contain"
              file={photos[active]}
            />
            <div className="flex flex-wrap justify-between gap-2">
              <Button
                variant="outline"
                disabled={active === 0}
                onClick={() => setActive(active - 1)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                disabled={active === photos.length - 1}
                onClick={() => setActive(active + 1)}
              >
                Next
              </Button>
              <AlertDialogCancel>Close</AlertDialogCancel>
            </div>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}
      <Button
        type="button"
        variant="outline"
        className="border-ink h-12 w-full border border-dashed text-base font-semibold sm:w-auto"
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
