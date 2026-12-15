import { Price } from "@components/atoms/price"
import { QuantityStepper } from "@components/molecules/quantity-stepper"
import Image from "next/image"
import Link from "next/link"
import type { ComponentProps } from "react"

export type CartLineProps = {
  href: string
  title: string
  image?: { src: string; alt: string }
  optionsLabel?: string
  price: ComponentProps<typeof Price>
  quantity: ComponentProps<typeof QuantityStepper>
  remove: { label: string; onClick: () => void }
  disabled: boolean
  errorMessage?: string
}

export function CartLine({
  href,
  title,
  image,
  optionsLabel,
  price,
  quantity,
  remove,
  disabled,
  errorMessage,
}: CartLineProps) {
  return (
    <div className="flex gap-4 py-5 md:gap-6 md:py-6">
      <Link
        href={href}
        tabIndex={-1}
        aria-hidden="true"
        className="relative block h-[100px] w-[80px] shrink-0 overflow-hidden rounded-lg bg-surface-sand md:h-[150px] md:w-[120px]"
      >
        {image && (
          <Image
            src={image.src}
            alt={image.alt}
            fill
            sizes="120px"
            className="object-cover"
          />
        )}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex justify-between gap-4">
          <Link
            href={href}
            className="text-base font-semibold leading-6 no-underline hover:text-cobalt md:text-lg"
          >
            {title}
          </Link>
          <Price {...price} className="whitespace-nowrap" />
        </div>
        {optionsLabel && (
          <span className="text-[15px] text-ink-muted">{optionsLabel}</span>
        )}
        <div className="mt-auto flex items-center gap-4 pt-2 md:gap-6">
          <QuantityStepper {...quantity} disabled={disabled} />
          <button
            type="button"
            disabled={disabled}
            onClick={remove.onClick}
            className="min-h-11 text-[15px] underline hover:text-cobalt focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt disabled:cursor-not-allowed disabled:opacity-50"
          >
            {remove.label}
          </button>
        </div>
        {errorMessage && (
          <p role="alert" className="text-sm text-danger">
            {errorMessage}
          </p>
        )}
      </div>
    </div>
  )
}
