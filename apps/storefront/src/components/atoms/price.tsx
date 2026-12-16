import { convertToLocale } from "@lib/util/money"
import { clsx } from "clsx"

type PriceProps = {
  amount: number
  currencyCode: string
  locale: string
  className?: string
  original?: { amount: number; label: string }
}

export function Price({
  amount,
  currencyCode,
  locale,
  className,
  original,
}: PriceProps) {
  const format = (value: number) =>
    convertToLocale({ amount: value, currency_code: currencyCode, locale })

  if (!original) {
    return (
      <span className={clsx("font-display text-price", className)}>
        {format(amount)}
      </span>
    )
  }

  return (
    <span
      className={clsx(
        "inline-flex flex-wrap items-baseline justify-end gap-x-2 font-display text-price",
        className,
      )}
    >
      <s className="text-[0.75em] font-normal text-ink-muted">
        <span className="sr-only">{original.label} </span>
        {format(original.amount)}
      </s>
      <span>{format(amount)}</span>
    </span>
  )
}
