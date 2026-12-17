import { useEffect, useRef } from 'react'

/** Display a selected file at its original aspect ratio and release its URL on replacement. */
export function LocalPhoto({ file, className }: { file: File; className: string }) {
  const image = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    if (image.current) image.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])
  return <img ref={image} alt={file.name} className={className} />
}
