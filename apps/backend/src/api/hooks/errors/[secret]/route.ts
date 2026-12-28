import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createHash, timingSafeEqual } from "node:crypto"
import { formatGlitchtipAlert } from "../../../../lib/glitchtip-alert"
import { sendTelegramMessage } from "../../../../lib/telegram"

const MIN_SECRET_LENGTH = 32

const digest = (text: string) => createHash("sha256").update(text).digest()

export const POST = async (
  req: MedusaRequest,
  res: MedusaResponse,
): Promise<void> => {
  const secret = process.env.GLITCHTIP_WEBHOOK_SECRET
  const token = process.env.TELEGRAM_BOT_TOKEN
  const chatId = process.env.TELEGRAM_CHAT_ID

  if (
    !secret ||
    secret.length < MIN_SECRET_LENGTH ||
    !token ||
    !chatId ||
    !timingSafeEqual(digest(req.params.secret), digest(secret))
  ) {
    res.sendStatus(404)
    return
  }

  try {
    await sendTelegramMessage(fetch, {
      token,
      chatId,
      text: formatGlitchtipAlert(req.body),
    })
    res.sendStatus(204)
  } catch (error) {
    req.scope
      .resolve(ContainerRegistrationKeys.LOGGER)
      .error(
        `Telegram error alert failed: ${
          error instanceof Error ? error.message : String(error)
        }`,
      )
    res.sendStatus(502)
  }
}
