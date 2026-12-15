import { MedusaError } from "@medusajs/framework/utils"

export type FetchImpl = (
  url: string,
  init: {
    method: string
    headers: Record<string, string>
    body: string
  },
) => Promise<{ ok: boolean; status: number }>

export type TelegramMessage = {
  token: string
  chatId: string
  text: string
}

export const sendTelegramMessage = async (
  fetchImpl: FetchImpl,
  { token, chatId, text }: TelegramMessage,
): Promise<void> => {
  const response = await fetchImpl(
    `https://api.telegram.org/bot${token}/sendMessage`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true,
      }),
    },
  )
  if (!response.ok) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Telegram sendMessage failed with status ${response.status}`,
    )
  }
}
