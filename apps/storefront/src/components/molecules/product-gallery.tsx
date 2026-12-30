"use client"

import { clsx } from "clsx"
import Image from "next/image"
import { useState, type ReactNode } from "react"
import { StageButton } from "@components/atoms/stage-button"

export type GalleryImage = {
  id: string
  src: string
  alt: string
  thumbnailLabel: string
}

type ProductGalleryProps = {
  images: GalleryImage[]
  viewer?: {
    open: boolean
    openLabel: string
    closeLabel: string
    onToggle: (open: boolean) => void
    content: ReactNode
  }
}

export function ProductGallery({ images, viewer }: ProductGalleryProps) {
  const album = images.map((image) => image.id).join(",")
  const [choice, setChoice] = useState({ album, id: images[0]?.id })
  if (choice.album !== album) setChoice({ album, id: images[0]?.id })
  const selected =
    images.find((image) => choice.album === album && image.id === choice.id) ??
    images[0]
  const viewing = viewer?.open ?? false

  return (
    <div className="flex min-w-0 flex-col gap-3 md:gap-4">
      <div
        data-placeholder={selected ? undefined : ""}
        className="relative aspect-square w-full overflow-hidden rounded-lg bg-surface-sand"
      >
        {selected && !viewing && (
          <Image
            src={selected.src}
            alt={selected.alt}
            fill
            priority
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-cover"
          />
        )}
        {viewing && viewer?.content}
        {viewer && (
          <StageButton
            className="absolute bottom-3 right-3"
            onClick={() => viewer.onToggle(!viewing)}
          >
            {viewing ? viewer.closeLabel : viewer.openLabel}
          </StageButton>
        )}
      </div>
      {images.length > 1 && (
        <ul className="flex gap-3 md:grid md:grid-cols-4 md:gap-4">
          {images.map((image) => {
            const pressed = !viewing && image.id === selected?.id

            return (
              <li key={image.id} className="h-16 w-16 md:h-auto md:w-auto">
                <button
                  type="button"
                  aria-label={image.thumbnailLabel}
                  aria-pressed={pressed}
                  onClick={() => {
                    setChoice({ album, id: image.id })
                    viewer?.onToggle(false)
                  }}
                  className={clsx(
                    "relative block aspect-square w-full overflow-hidden rounded-lg bg-surface-sand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-petrol",
                    pressed &&
                      "outline outline-2 outline-offset-2 outline-petrol",
                  )}
                >
                  <Image
                    src={image.src}
                    alt=""
                    fill
                    sizes="(min-width: 768px) 12vw, 64px"
                    className="object-cover"
                  />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
