import type { HttpTypes } from "@medusajs/types"
import { toCartLines, type CartLineData } from "@modules/cart/lib/cart-view"

export type OrderConfirmationData = {
  displayId: number | string
  currencyCode: string
  total: number
  discountTotal?: number
  lines: CartLineData[]
}

export function toOrderConfirmation(
  order: HttpTypes.StoreOrder,
  countryCode: string,
  variantCounts: Record<string, number> = {},
): OrderConfirmationData {
  return {
    displayId: order.display_id ?? order.id,
    currencyCode: order.currency_code,
    total: order.total,
    discountTotal: order.discount_total ?? 0,
    lines: toCartLines(order, countryCode, variantCounts),
  }
}
