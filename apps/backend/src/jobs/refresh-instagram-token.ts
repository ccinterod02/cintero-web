import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { SOCIAL_MODULE } from "../modules/social"
import { refreshInstagramToken } from "../lib/instagram-token"

export default async function refreshInstagramTokenJob(
  container: MedusaContainer,
): Promise<void> {
  const seed = process.env.INSTAGRAM_ACCESS_TOKEN
  if (!seed) return
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const token = process.env.TELEGRAM_BOT_TOKEN
  const chatId = process.env.TELEGRAM_CHAT_ID
  try {
    await refreshInstagramToken({
      store: container.resolve(SOCIAL_MODULE) as any,
      seed,
      fetchImpl: fetch as any,
      logger,
      now: new Date(),
      telegram: token && chatId ? { token, chatId } : undefined,
    })
  } catch (error) {
    logger.error(
      `Instagram token refresh failed: ${
        error instanceof Error ? error.message : String(error)
      }`,
    )
  }
}

export const config = {
  name: "refresh-instagram-token",
  schedule: "0 4 * * *",
}
