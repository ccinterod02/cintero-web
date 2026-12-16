import { Price } from "@components/atoms/price"
import Image from "next/image"
import type { ComponentProps } from "react"

type PriceProps = ComponentProps<typeof Price>

export type OrderSummaryLine = {
  id: string
  title: string
  image?: { src: string; alt: string }
  optionsLabel?: string
  quantityLabel: string
  price: PriceProps
}

export type OrderSummaryProps = {
  title: string
  detailsLabel: string
  lines: OrderSummaryLine[]
  discount?: { label: string; amount: PriceProps }
  totalLabel: string
  total: PriceProps
}

export function OrderSummaryAside({
  title,
  lines,
  discount,
  totalLabel,
  total,
}: OrderSummaryProps) {
  return (
    <aside
      aria-label={title}
      className="hidden flex-col gap-4 rounded-lg border border-ink bg-surface-raised p-6 md:flex"
    >
      <h2 className="font-display text-display-m">{title}</h2>
      <ul className="flex flex-col gap-4">
        {lines.map((line) => (
          <li key={line.id} className="flex items-center gap-3.5">
            <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-md bg-surface-sand">
              {line.image && (
                <Image
                  src={line.image.src}
                  alt={line.image.alt}
                  fill
                  sizes="64px"
                  className="object-cover"
                />
              )}
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-[15px] leading-5">
              <span className="font-semibold">{line.title}</span>
              <span className="text-ink-muted">
                {[line.optionsLabel, line.quantityLabel]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </div>
            <Price
              {...line.price}
              className="!font-sans !text-[15px] !font-semibold"
            />
          </li>
        ))}
      </ul>
      {discount && (
        <div className="flex justify-between gap-3 border-t border-ink pt-4 text-[15px]">
          <span>{discount.label}</span>
          <Price
            {...discount.amount}
            className="!font-sans !text-[15px] !font-semibold"
          />
        </div>
      )}
      <div className="flex items-baseline justify-between gap-3 border-t border-ink pt-4">
        <span className="font-semibold">{totalLabel}</span>
        <Price {...total} className="!text-[28px]" />
      </div>
    </aside>
  )
}

export function OrderSummaryDetails({
  detailsLabel,
  lines,
  discount,
  total,
}: OrderSummaryProps) {
  return (
    <details className="rounded-lg border border-ink bg-surface-raised md:hidden">
      <summary className="flex min-h-[52px] cursor-pointer items-center justify-between gap-3 px-4 text-[15px] font-semibold">
        <span>{detailsLabel}</span>
        <Price {...total} className="!text-xl" />
      </summary>
      <ul className="flex flex-col gap-2 px-4 pb-4 text-sm leading-5">
        {lines.map((line) => (
          <li key={line.id} className="flex justify-between gap-3">
            <span>
              {[line.title, line.optionsLabel].filter(Boolean).join(" · ")}
            </span>
            <Price
              {...line.price}
              className="!font-sans !text-sm !font-normal"
            />
          </li>
        ))}
        {discount && (
          <li className="flex justify-between gap-3 border-t border-ink pt-2">
            <span>{discount.label}</span>
            <Price
              {...discount.amount}
              className="!font-sans !text-sm !font-normal"
            />
          </li>
        )}
      </ul>
    </details>
  )
}
