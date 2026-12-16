import { ButtonLink } from "@components/atoms/button"
import { Price } from "@components/atoms/price"
import type { ComponentProps } from "react"

type Step = { title: string; description: string }

type SummaryLine = {
  id: string
  title: string
  optionsLabel?: string
  quantityLabel: string
  price: ComponentProps<typeof Price>
}

export type OrderConfirmationProps = {
  titleStart: string
  titleAccent: string
  orderNumber: { label: string; value: string }
  message: string
  stepsLabel: string
  steps: Step[]
  summary: {
    title: string
    lines: SummaryLine[]
    discount?: { label: string; amount: ComponentProps<typeof Price> }
    totalLabel: string
    total: ComponentProps<typeof Price>
  }
  action: { label: string; href: string }
}

export function OrderConfirmation({
  titleStart,
  titleAccent,
  orderNumber,
  message,
  stepsLabel,
  steps,
  summary,
  action,
}: OrderConfirmationProps) {
  return (
    <div className="mx-auto flex max-w-[760px] flex-col gap-8 px-4 pb-16 pt-10 md:gap-10 md:px-6 md:pb-24 md:pt-[72px]">
      <section className="flex flex-col items-start gap-4">
        <svg
          viewBox="0 0 64 64"
          width="64"
          height="64"
          aria-hidden="true"
          className="text-cobalt"
        >
          <circle cx="32" cy="32" r="32" fill="currentColor" />
          <path
            d="M20 33l8 8 16-17"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <h1 className="font-display text-[36px] font-semibold leading-10 md:text-[56px] md:leading-[60px]">
          {titleStart}
          <em className="text-cobalt">{titleAccent}</em>
        </h1>
        <p className="text-[15px] leading-[22px] text-ink-muted md:text-base md:leading-6">
          {orderNumber.label}{" "}
          <strong className="text-ink">{orderNumber.value}</strong>
        </p>
        <p className="text-[17px] leading-[26px] md:text-[19px] md:leading-[30px]">
          {message}
        </p>
      </section>

      <ol
        aria-label={stepsLabel}
        className="m-0 flex list-none flex-col p-0 md:grid md:grid-cols-3 md:gap-6"
      >
        {steps.map((step, index) => {
          const current = index === 0

          return (
            <li
              key={step.title}
              aria-current={current ? "step" : undefined}
              className={`flex items-start gap-3 pb-5 last:pb-0 md:flex-col md:gap-2 md:border-t-[3px] md:pb-0 md:pt-4 ${
                current ? "md:border-cobalt" : "md:border-ink md:border-t"
              }`}
            >
              <span
                aria-hidden="true"
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold md:hidden ${
                  current
                    ? "bg-cobalt text-on-cobalt"
                    : "border-[1.5px] border-ink"
                }`}
              >
                {index + 1}
              </span>
              <span
                aria-hidden="true"
                className={`hidden font-display text-[28px] font-semibold italic leading-none md:block ${
                  current ? "text-cobalt" : ""
                }`}
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="flex flex-col gap-0.5 md:gap-2">
                <span className="text-base font-semibold md:text-[17px]">
                  {step.title}
                </span>
                <span className="text-sm leading-5 text-ink-muted md:text-[15px] md:leading-[22px]">
                  {step.description}
                </span>
              </span>
            </li>
          )
        })}
      </ol>

      <section
        aria-labelledby="order-summary-title"
        className="flex flex-col gap-3 rounded-lg border border-ink bg-surface-raised p-4 text-[15px] leading-[22px] md:gap-3.5 md:p-6 md:text-base md:leading-6"
      >
        <h2 id="order-summary-title" className="font-display text-display-m">
          {summary.title}
        </h2>
        <ul
          aria-labelledby="order-summary-title"
          className="m-0 flex list-none flex-col gap-3 p-0 md:gap-3.5"
        >
          {summary.lines.map((line) => (
            <li key={line.id} className="flex justify-between gap-3">
              <span className="flex min-w-0 flex-col">
                <span>{line.title}</span>
                {line.optionsLabel && (
                  <span className="text-ink-muted">{line.optionsLabel}</span>
                )}
                <span className="text-ink-muted">{line.quantityLabel}</span>
              </span>
              <Price
                {...line.price}
                className="whitespace-nowrap !text-base !font-normal"
              />
            </li>
          ))}
        </ul>
        {summary.discount && (
          <div className="flex justify-between gap-3">
            <span>{summary.discount.label}</span>
            <Price
              {...summary.discount.amount}
              className="whitespace-nowrap !text-base !font-normal"
            />
          </div>
        )}
        <div className="flex items-baseline justify-between gap-3 border-t border-ink pt-3 md:pt-3.5">
          <span className="font-semibold">{summary.totalLabel}</span>
          <Price {...summary.total} className="!text-2xl md:!text-[28px]" />
        </div>
      </section>

      <ButtonLink
        href={action.href}
        variant="secondary"
        className="w-full md:w-auto md:self-start md:px-8"
      >
        {action.label}
      </ButtonLink>
    </div>
  )
}
