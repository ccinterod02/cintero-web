"use client"

import { clsx } from "clsx"
import Image from "next/image"
import { useState } from "react"

export type GalleryImage = {
  id: string
  src: string
  alt: string
  thumbnailLabel: string
}

type ProductGalleryProps = {
  images: GalleryImage[]
}

export function ProductGallery({ images }: ProductGalleryProps) {
  const [selectedId, setSelectedId] = useState(images[0]?.id)
  const selected = images.find((image) => image.id === selectedId) ?? images[0]

  return (
    <div className="flex min-w-0 flex-col gap-3 md:gap-4">
      <div
        data-placeholder={selected ? undefined : ""}
        className="relative aspect-square w-full overflow-hidden rounded-lg bg-surface-sand"
      >
        {selected && (
          <Image
            src={selected.src}
            alt={selected.alt}
            fill
            priority
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-cover"
          />
        )}
      </div>
      {images.length > 1 && (
        <ul className="flex gap-3 md:grid md:grid-cols-4 md:gap-4">
          {images.map((image) => {
            const pressed = image.id === selected?.id

            return (
              <li key={image.id} className="h-16 w-16 md:h-auto md:w-auto">
                <button
                  type="button"
                  aria-label={image.thumbnailLabel}
                  aria-pressed={pressed}
                  onClick={() => setSelectedId(image.id)}
                  className={clsx(
                    "relative block aspect-square w-full overflow-hidden rounded-lg bg-surface-sand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt",
                    pressed &&
                      "outline outline-2 outline-offset-2 outline-cobalt",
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
