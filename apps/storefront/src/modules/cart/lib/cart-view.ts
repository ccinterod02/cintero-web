import type { HttpTypes } from "@medusajs/types"

export type CartLineData = {
  id: string
  href: string
  title: string
  image?: { src: string; alt: string }
  optionsLabel?: string
  total: number
  currencyCode: string
  quantity: number
}

export type CartSummaryData = {
  subtotal: number
  total: number
  currencyCode: string
}

type CartLike = HttpTypes.StoreCart | HttpTypes.StoreOrder | null | undefined

const toOptionsLabel = (variantTitle: string | null | undefined) =>
  variantTitle && !/^default/i.test(variantTitle) ? variantTitle : undefined

export function toCartLines(
  cart: CartLike,
  countryCode: string,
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
      optionsLabel: toOptionsLabel(item.variant_title),
      total: item.total ?? item.unit_price * item.quantity,
      currencyCode: cart?.currency_code ?? "",
      quantity: item.quantity,
    }
  })
}

export function toCartSummary(cart: HttpTypes.StoreCart): CartSummaryData {
  return {
    subtotal: cart.subtotal,
    total: cart.total,
    currencyCode: cart.currency_code,
  }
}
