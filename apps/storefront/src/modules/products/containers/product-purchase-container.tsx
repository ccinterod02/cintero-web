"use client"

import { ProductPurchase } from "@components/organisms/product-purchase"
import { addToCart } from "@lib/data/cart"
import { notifyCartUpdated } from "@lib/util/cart-events"
import type { HttpTypes } from "@medusajs/types"
import { trackEvent } from "@modules/analytics/lib/analytics"
import {
  findVariant,
  getPurchaseState,
  selectPrice,
  toOptionGroups,
} from "@modules/products/lib/product-view"
import { useLocale, useTranslations } from "next-intl"
import { useState, type ReactNode } from "react"
import { useProductSelection } from "./product-selection"

type ProductPurchaseContainerProps = {
  product: HttpTypes.StoreProduct
  countryCode: string
  children?: ReactNode
}

export function ProductPurchaseContainer({
  product,
  countryCode,
  children,
}: ProductPurchaseContainerProps) {
  const t = useTranslations("Product")
  const locale = useLocale()
  const [selection, setSelection] = useProductSelection(product)
  const [quantity, setQuantity] = useState(1)
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const [added, setAdded] = useState(false)

  const variant = findVariant(product, selection)
  const purchase = getPurchaseState(variant)
  const price = selectPrice(product, variant?.id)

  const handleAdd = async () => {
    if (!variant) {
      return
    }

    setPending(true)
    setFailed(false)
    setAdded(false)

    try {
      await addToCart({ variantId: variant.id, quantity, countryCode })
      notifyCartUpdated()
      trackEvent("add_to_cart", { product: product.title, quantity })
      setAdded(true)
    } catch {
      setFailed(true)
    } finally {
      setPending(false)
    }
  }

  return (
    <ProductPurchase
      title={product.title}
      price={price && { ...price, locale }}
      description={product.description ?? undefined}
      optionGroups={toOptionGroups(product, selection).map((group) => ({
        ...group,
        onChange: (value: string) =>
          setSelection((current) => ({ ...current, [group.id]: value })),
      }))}
      quantity={{
        label: t("quantity"),
        decreaseLabel: t("decreaseQuantity"),
        increaseLabel: t("increaseQuantity"),
        value: quantity,
        onChange: setQuantity,
      }}
      action={{
        label: t("addToCart"),
        pendingLabel: t("adding"),
        pending,
        onClick: handleAdd,
        disabledReason: purchase.canBuy
          ? undefined
          : purchase.reason === "unavailable"
            ? t("selectionUnavailable")
            : t("outOfStock"),
        errorMessage: failed ? t("addError") : undefined,
      }}
      notes={{
        label: t("notesLabel"),
        items: [t("notes.payment"), t("notes.leadTime"), t("notes.delivery")],
      }}
      added={
        added
          ? {
              message: t("added", { title: product.title }),
              viewCart: { label: t("viewCart"), href: `/${countryCode}/cart` },
              dismiss: {
                label: t("keepShopping"),
                onClick: () => setAdded(false),
              },
            }
          : undefined
      }
    >
      {children}
    </ProductPurchase>
  )
}
