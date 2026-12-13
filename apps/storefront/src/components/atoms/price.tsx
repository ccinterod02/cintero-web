import { convertToLocale } from "@lib/util/money"
import { clsx } from "clsx"

type PriceProps = {
  amount: number
  currencyCode: string
  locale: string
  className?: string
}

export function Price({ amount, currencyCode, locale, className }: PriceProps) {
  return (
    <span className={clsx("font-display text-price", className)}>
      {convertToLocale({ amount, currency_code: currencyCode, locale })}
    </span>
  )
}
