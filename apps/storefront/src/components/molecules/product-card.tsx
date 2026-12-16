import { Price } from "@components/atoms/price"
import Image from "next/image"
import Link from "next/link"
import type { ComponentProps } from "react"

export type ProductCardProps = {
  href: string
  title: string
  categoryLabel?: string
  image?: { src: string; alt: string }
  price?: ComponentProps<typeof Price>
}

export function ProductCard({
  href,
  title,
  categoryLabel,
  image,
  price,
}: ProductCardProps) {
  return (
    <article className="group flex flex-col gap-2.5">
      <Link href={href} tabIndex={-1} aria-hidden="true" className="block">
        <div className="relative aspect-[4/5] w-full overflow-hidden rounded-lg bg-surface-sand">
          {image && (
            <Image
              src={image.src}
              alt={image.alt}
              fill
              sizes="(min-width: 768px) 25vw, 50vw"
              className="ui-image-zoom object-cover"
            />
          )}
        </div>
      </Link>
      {categoryLabel && (
        <span className="text-xs font-semibold uppercase tracking-[0.1em]">
          {categoryLabel}
        </span>
      )}
      <h3 className="text-[17px] font-semibold leading-snug">
        <Link
          href={href}
          className="ui-transition no-underline hover:text-cobalt"
        >
          {title}
        </Link>
      </h3>
      {price && <Price {...price} />}
    </article>
  )
}
