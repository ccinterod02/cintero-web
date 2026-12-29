import { Button, ButtonLink } from "@components/atoms/button"
import { Price } from "@components/atoms/price"
import {
  ColorSwatchGroup,
  type ColorOption,
} from "@components/molecules/color-swatch-group"
import {
  ChipRadioGroup,
  type ChipOption,
} from "@components/molecules/chip-radio-group"
import { NoteList } from "@components/molecules/note-list"
import { QuantityStepper } from "@components/molecules/quantity-stepper"
import type { ComponentProps, ReactNode } from "react"

type GroupBase = {
  id: string
  label: string
  value: string
}

export type OptionGroupData =
  | (GroupBase & { kind: "color"; options: ColorOption[] })
  | (GroupBase & { kind: "chip"; options: ChipOption[] })

type OptionGroup = OptionGroupData & {
  onChange: (id: string) => void
}

export type ProductPurchaseProps = {
  title: string
  price?: ComponentProps<typeof Price>
  description?: string
  optionGroups: OptionGroup[]
  quantity: {
    label: string
    decreaseLabel: string
    increaseLabel: string
    value: number
    onChange: (value: number) => void
  }
  action: {
    label: string
    pendingLabel: string
    pending: boolean
    onClick: () => void
    disabledReason?: string
    errorMessage?: string
  }
  notes?: ComponentProps<typeof NoteList>
  added?: {
    message: string
    viewCart: { label: string; href: string }
    dismiss: { label: string; onClick: () => void }
  }
  children?: ReactNode
}

export function ProductPurchase({
  title,
  price,
  description,
  optionGroups,
  quantity,
  action,
  notes,
  added,
  children,
}: ProductPurchaseProps) {
  const reasonId = "purchase-disabled-reason"

  return (
    <div className="flex min-w-0 flex-col gap-4 md:gap-6">
      <h1 className="font-display text-[32px] font-semibold leading-[38px] md:text-[44px] md:leading-[50px]">
        {title}
      </h1>
      {price && (
        <Price
          {...price}
          className="!text-[26px] !leading-8 md:!text-[30px] md:!leading-9"
        />
      )}
      {description && (
        <p className="whitespace-pre-line text-base leading-6 md:text-[17px] md:leading-[27px]">
          {description}
        </p>
      )}
      {optionGroups.map((group) =>
        group.kind === "color" ? (
          <ColorSwatchGroup key={group.id} {...group} />
        ) : (
          <ChipRadioGroup key={group.id} {...group} />
        ),
      )}
      <div className="flex flex-col gap-4 md:flex-row md:flex-wrap md:items-end">
        <div className="flex flex-col gap-2 md:gap-2.5">
          <span className="text-[15px] font-semibold">{quantity.label}</span>
          <QuantityStepper {...quantity} className="self-start" />
        </div>
        <div className="flex flex-col gap-2 md:flex-1 md:basis-56">
          <Button
            fullWidth
            disabled={action.pending || !!action.disabledReason}
            aria-busy={action.pending}
            aria-describedby={action.disabledReason ? reasonId : undefined}
            onClick={action.onClick}
          >
            {action.pending ? action.pendingLabel : action.label}
          </Button>
          {action.disabledReason && (
            <p id={reasonId} className="text-sm text-ink-muted">
              {action.disabledReason}
            </p>
          )}
          {action.errorMessage && (
            <p role="alert" className="text-sm text-danger">
              {action.errorMessage}
            </p>
          )}
        </div>
      </div>
      <div role="status" aria-live="polite" className="empty:hidden">
        {added && (
          <div className="flex flex-col gap-3 rounded-lg border border-ink bg-surface-raised p-4">
            <p className="text-base font-semibold">{added.message}</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <ButtonLink href={added.viewCart.href}>
                {added.viewCart.label}
              </ButtonLink>
              <Button variant="secondary" onClick={added.dismiss.onClick}>
                {added.dismiss.label}
              </Button>
            </div>
          </div>
        )}
      </div>
      {notes && <NoteList {...notes} />}
      {children}
    </div>
  )
}
