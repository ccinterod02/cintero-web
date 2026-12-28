import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  ORDER_ALERT_FIELDS,
  formatOrderAlert,
  type OrderAlertData,
} from "../lib/order-alert"
import { reportError } from "../lib/error-reporting"
import { sendTelegramMessage } from "../lib/telegram"

export default async function orderPlacedTelegramHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>): Promise<void> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const token = process.env.TELEGRAM_BOT_TOKEN
  const chatId = process.env.TELEGRAM_CHAT_ID

  if (!token || !chatId) {
    logger.warn(
      "Telegram order alert skipped: TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is not set",
    )
    return
  }

  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const {
      data: [order],
    } = await query.graph({
      entity: "order",
      fields: ORDER_ALERT_FIELDS,
      filters: { id: data.id },
    })
    const text = formatOrderAlert(
      order as unknown as OrderAlertData,
      process.env.MEDUSA_ADMIN_URL || undefined,
    )
    await sendTelegramMessage(fetch, { token, chatId, text })
  } catch (error) {
    reportError(error, "Telegram order alert")
    logger.error(
      `Telegram order alert failed for order ${data.id}: ${
        error instanceof Error ? error.message : String(error)
      }`,
    )
  }
}

export const config: SubscriberConfig = {
  event: "order.placed",
}
