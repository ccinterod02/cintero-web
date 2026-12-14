import type { HttpTypes } from "@medusajs/types"
import { toCartLines, type CartLineData } from "@modules/cart/lib/cart-view"

export type OrderConfirmationData = {
  displayId: number | string
  currencyCode: string
  total: number
  lines: CartLineData[]
}

export function toOrderConfirmation(
  order: HttpTypes.StoreOrder,
  countryCode: string,
): OrderConfirmationData {
  return {
    displayId: order.display_id ?? order.id,
    currencyCode: order.currency_code,
    total: order.total,
    lines: toCartLines(order, countryCode),
  }
}
