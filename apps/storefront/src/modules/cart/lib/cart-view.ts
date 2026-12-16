import type { HttpTypes } from "@medusajs/types"

export type CartLineData = {
  id: string
  href: string
  title: string
  image?: { src: string; alt: string }
  optionsLabel?: string
  total: number
  originalTotal?: number
  currencyCode: string
  quantity: number
}

export type CartSummaryData = {
  subtotal: number
  total: number
  discountTotal?: number
  currencyCode: string
}

type CartLike = HttpTypes.StoreCart | HttpTypes.StoreOrder | null | undefined

const toOptionsLabel = (
  variantTitle: string | null | undefined,
  variantCount: number | undefined,
) =>
  variantTitle && variantCount !== 1 && !/^default/i.test(variantTitle)
    ? variantTitle
    : undefined

const toOriginalTotal = (item: {
  total?: number
  original_total?: number
  discount_total?: number
}) =>
  (item.discount_total ?? 0) > 0 &&
  item.original_total !== undefined &&
  item.original_total > (item.total ?? 0)
    ? item.original_total
    : undefined

export function toCartLines(
  cart: CartLike,
  countryCode: string,
  variantCounts: Record<string, number> = {},
): CartLineData[] {
  const items = [...(cart?.items ?? [])].sort((a, b) =>
    (a.created_at ?? "") > (b.created_at ?? "") ? -1 : 1,
  )

  return items.map((item) => {
    const title = item.product_title ?? item.title

    return {
      id: item.id,
      href: item.product_handle
        ? `/${countryCode}/products/${item.product_handle}`
        : `/${countryCode}/store`,
      title,
      image: item.thumbnail ? { src: item.thumbnail, alt: title } : undefined,
      optionsLabel: toOptionsLabel(
        item.variant_title,
        variantCounts[item.product_id ?? ""],
      ),
      total: item.total ?? item.unit_price * item.quantity,
      originalTotal: toOriginalTotal(item),
      currencyCode: cart?.currency_code ?? "",
      quantity: item.quantity,
    }
  })
}

export function toCartSummary(cart: HttpTypes.StoreCart): CartSummaryData {
  return {
    subtotal: cart.subtotal,
    total: cart.total,
    discountTotal: cart.discount_total ?? 0,
    currencyCode: cart.currency_code,
  }
}
