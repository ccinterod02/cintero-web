type OrderAlertItem = {
  title: string
  quantity: number
}

export type OrderAlertData = {
  id: string
  display_id: number
  currency_code: string
  total: number | string
  items?: OrderAlertItem[] | null
}

export const ORDER_ALERT_FIELDS = [
  "id",
  "display_id",
  "currency_code",
  "total",
  "items.title",
  "items.quantity",
]

const formatTotal = (total: number | string, currencyCode: string) =>
  new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: currencyCode.toUpperCase(),
  }).format(Number(total))

const trimTrailingSlashes = (value: string) => {
  let end = value.length
  while (value.endsWith("/", end)) {
    end -= 1
  }
  return value.slice(0, end)
}

export const formatOrderAlert = (
  order: OrderAlertData,
  adminUrl?: string,
): string => {
  const lines = [`Nuevo pedido #${order.display_id}`, ""]
  for (const item of order.items ?? []) {
    lines.push(`${item.quantity} x ${item.title}`)
  }
  lines.push("", `Total: ${formatTotal(order.total, order.currency_code)}`)
  if (adminUrl) {
    lines.push("", `${trimTrailingSlashes(adminUrl)}/orders/${order.id}`)
  }
  return lines.join("\n")
}
