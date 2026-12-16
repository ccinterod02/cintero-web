"use client"

import { CartView } from "@components/organisms/cart-view"
import { deleteLineItem, updateLineItem } from "@lib/data/cart"
import { notifyCartUpdated } from "@lib/util/cart-events"
import type { CartLineData, CartSummaryData } from "@modules/cart/lib/cart-view"
import { useLocale, useTranslations } from "next-intl"
import { useRouter } from "next/navigation"
import { useState } from "react"

type CartContainerProps = {
  lines: CartLineData[]
  summary: CartSummaryData
  countryCode: string
}

type Failure = { lineId: string; kind: "update" | "remove" }

export function CartContainer({
  lines,
  summary,
  countryCode,
}: CartContainerProps) {
  const t = useTranslations("Cart")
  const locale = useLocale()
  const router = useRouter()
  const [pendingLineId, setPendingLineId] = useState<string>()
  const [failure, setFailure] = useState<Failure>()

  const run = async (
    lineId: string,
    kind: Failure["kind"],
    action: () => Promise<unknown>,
  ) => {
    setPendingLineId(lineId)
    setFailure(undefined)

    try {
      await action()
      notifyCartUpdated()
      router.refresh()
    } catch {
      setFailure({ lineId, kind })
    } finally {
      setPendingLineId(undefined)
    }
  }

  const pieces = lines.reduce((sum, line) => sum + line.quantity, 0)
  const price = (amount: number) => ({
    amount,
    currencyCode: summary.currencyCode,
    locale,
  })

  return (
    <CartView
      titleStart={t("titleStart")}
      titleAccent={t("titleAccent")}
      countLabel={t("pieceCount", { count: pieces })}
      lines={lines.map((line) => ({
        id: line.id,
        href: line.href,
        title: line.title,
        image: line.image,
        optionsLabel: line.optionsLabel,
        price: {
          ...price(line.total),
          currencyCode: line.currencyCode,
          original:
            line.originalTotal === undefined
              ? undefined
              : { amount: line.originalTotal, label: t("before") },
        },
        quantity: {
          label: t("quantity"),
          decreaseLabel: t("decreaseQuantity"),
          increaseLabel: t("increaseQuantity"),
          value: line.quantity,
          onChange: (quantity: number) =>
            run(line.id, "update", () =>
              updateLineItem({ lineId: line.id, quantity }),
            ),
        },
        remove: {
          label: t("remove"),
          onClick: () => run(line.id, "remove", () => deleteLineItem(line.id)),
        },
        disabled: pendingLineId === line.id,
        errorMessage:
          failure?.lineId === line.id
            ? t(failure.kind === "update" ? "updateError" : "removeError")
            : undefined,
      }))}
      summary={{
        title: t("summary"),
        subtotalLabel: t("subtotal"),
        subtotal: price(summary.subtotal),
        discount: summary.discountTotal
          ? { label: t("discount"), amount: price(-summary.discountTotal) }
          : undefined,
        totalLabel: t("total"),
        total: price(summary.total),
        note: t("note"),
        checkout: { label: t("checkout"), href: `/${countryCode}/checkout` },
        continueShopping: {
          label: t("continueShopping"),
          href: `/${countryCode}/store`,
        },
      }}
      empty={{
        message: t("empty"),
        action: { label: t("emptyAction"), href: `/${countryCode}/store` },
      }}
    />
  )
}
