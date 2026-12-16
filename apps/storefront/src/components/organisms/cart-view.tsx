import { ButtonLink } from "@components/atoms/button"
import { Price } from "@components/atoms/price"
import { CartLine, type CartLineProps } from "@components/molecules/cart-line"
import Link from "next/link"
import type { ComponentProps } from "react"

type PriceProps = ComponentProps<typeof Price>

export type CartViewProps = {
  titleStart: string
  titleAccent?: string
  countLabel: string
  lines: (CartLineProps & { id: string })[]
  summary: {
    title: string
    subtotalLabel: string
    subtotal: PriceProps
    discount?: { label: string; amount: PriceProps }
    totalLabel: string
    total: PriceProps
    note: string
    checkout: { label: string; href: string }
    continueShopping: { label: string; href: string }
  }
  empty: {
    message: string
    action: { label: string; href: string }
  }
}

export function CartView({
  titleStart,
  titleAccent,
  countLabel,
  lines,
  summary,
  empty,
}: CartViewProps) {
  if (lines.length === 0) {
    return (
      <div className="mx-auto flex max-w-[1200px] flex-col items-start gap-6 px-4 pb-20 pt-10 md:px-6 md:pt-14">
        <p className="text-body-l text-ink-muted">{empty.message}</p>
        <ButtonLink href={empty.action.href}>{empty.action.label}</ButtonLink>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-16 pt-6 md:px-6 md:pb-20 md:pt-14">
      <header className="flex flex-col gap-1 pb-4 md:pb-6">
        <h1 className="font-display text-[36px] font-semibold leading-10 md:text-[56px] md:leading-[60px]">
          {titleStart}
          {titleAccent && <em className="text-cobalt">{titleAccent}</em>}
        </h1>
        <p className="text-[15px] leading-[22px] text-ink-muted md:text-[17px] md:leading-[26px]">
          {countLabel}
        </p>
      </header>
      <div className="flex flex-col gap-8 md:flex-row md:items-start md:gap-12">
        <ul className="min-w-0 flex-1 divide-y divide-ink border-y border-ink">
          {lines.map(({ id, ...line }) => (
            <li key={id}>
              <CartLine {...line} />
            </li>
          ))}
        </ul>
        <aside
          aria-label={summary.title}
          className="flex w-full flex-col gap-4 md:max-w-[400px] md:flex-1"
        >
          <div className="flex flex-col gap-4 rounded-lg border border-ink bg-surface-raised p-5 text-base md:p-6">
            <h2 className="font-display text-display-m">{summary.title}</h2>
            <div className="flex justify-between gap-3">
              <span>{summary.subtotalLabel}</span>
              <Price
                {...summary.subtotal}
                className="!text-base !font-normal"
              />
            </div>
            {summary.discount && (
              <div className="flex justify-between gap-3">
                <span>{summary.discount.label}</span>
                <Price
                  {...summary.discount.amount}
                  className="!text-base !font-normal"
                />
              </div>
            )}
            <div className="flex items-baseline justify-between gap-3 border-t border-ink pt-4">
              <span className="font-semibold">{summary.totalLabel}</span>
              <Price {...summary.total} className="!text-[28px]" />
            </div>
            <p className="text-sm leading-5 text-ink-muted">{summary.note}</p>
            <ButtonLink href={summary.checkout.href} fullWidth>
              {summary.checkout.label}
            </ButtonLink>
          </div>
          <Link
            href={summary.continueShopping.href}
            className="flex min-h-11 items-center self-center text-[15px] font-semibold hover:text-cobalt"
          >
            {summary.continueShopping.label}
          </Link>
        </aside>
      </div>
    </div>
  )
}
