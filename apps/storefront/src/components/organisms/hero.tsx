import { ButtonLink } from "@components/atoms/button"
import Image from "next/image"
import Link from "next/link"

type Action = { label: string; href: string }

export type HeroProps = {
  headlineStart: string
  headlineAccent: string
  headlineEnd: string
  description: string
  primaryAction: Action
  secondaryAction: Action
  image?: { src: string; alt: string; href?: string }
}

export function Hero({
  headlineStart,
  headlineAccent,
  headlineEnd,
  description,
  primaryAction,
  secondaryAction,
  image,
}: HeroProps) {
  const picture = image && (
    <Image
      src={image.src}
      alt={image.alt}
      fill
      priority
      sizes="(min-width: 768px) 50vw, 100vw"
      className="ui-image-zoom object-cover"
    />
  )

  return (
    <section className="mx-auto flex max-w-[1200px] flex-col gap-10 px-4 pb-12 pt-8 md:flex-row md:items-center md:gap-14 md:px-6 md:pb-20 md:pt-16">
      <div className="flex min-w-0 flex-1 flex-col gap-6">
        <h1 className="font-display text-[40px] font-semibold leading-[1.05] md:text-display-xl">
          {headlineStart}
          <em className="text-petrol">{headlineAccent}</em>
          {headlineEnd}
        </h1>
        <p className="max-w-[500px] text-body-l">{description}</p>
        <div className="flex flex-wrap items-center gap-6">
          <ButtonLink href={primaryAction.href}>
            {primaryAction.label}
          </ButtonLink>
          <Link
            href={secondaryAction.href}
            className="ui-transition inline-flex min-h-[52px] items-center text-[17px] font-semibold underline hover:text-petrol"
          >
            {secondaryAction.label}
          </Link>
        </div>
      </div>
      <div className="relative min-w-0 flex-1 pb-5 pr-5">
        <div
          aria-hidden="true"
          className="absolute bottom-0 left-7 right-0 top-7 rounded-lg bg-teal"
        />
        <div
          data-picture-slot
          className="relative aspect-square w-full overflow-hidden rounded-lg bg-surface-sand outline-2 outline-offset-2 outline-petrol has-[a:focus-visible]:outline"
        >
          {image?.href ? (
            <Link href={image.href} className="group absolute inset-0">
              {picture}
            </Link>
          ) : (
            picture
          )}
        </div>
      </div>
    </section>
  )
}
