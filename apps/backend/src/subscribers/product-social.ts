import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { SOCIAL_MODULE } from "../modules/social"
import { publishProductToSocial } from "../lib/social-publishing"

type ProductRecord = {
  id: string
  status: string
  title: string
  description?: string | null
  handle: string
  images?: { url: string; rank?: number | null }[] | null
}

const PRODUCT_FIELDS = [
  "id",
  "status",
  "title",
  "description",
  "handle",
  "images.url",
  "images.rank",
]

export default async function productSocialHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>): Promise<void> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const pageId = process.env.META_PAGE_ID
  const accessToken = process.env.META_PAGE_ACCESS_TOKEN
  const instagramUserId = process.env.META_INSTAGRAM_USER_ID
  const storefrontUrl = process.env.STOREFRONT_URL

  if (!pageId || !accessToken || !instagramUserId || !storefrontUrl) {
    logger.warn(
      "Social publishing skipped: META_PAGE_ID, META_PAGE_ACCESS_TOKEN, META_INSTAGRAM_USER_ID or STOREFRONT_URL is not set",
    )
    return
  }

  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const {
      data: [product],
    } = await query.graph({
      entity: "product",
      fields: PRODUCT_FIELDS,
      filters: { id: data.id },
    })
    const record = product as unknown as ProductRecord | undefined
    if (!record || record.status !== "published") return

    const social = container.resolve(SOCIAL_MODULE) as any
    if (!(await social.hasBaseline())) {
      logger.warn(
        "Social publishing skipped: no baseline recorded, run the record-social-baseline script first",
      )
      return
    }

    const token = process.env.TELEGRAM_BOT_TOKEN
    const chatId = process.env.TELEGRAM_CHAT_ID
    const imageUrls = [...(record.images ?? [])]
      .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
      .map((image) => image.url)

    if (imageUrls.length === 0) {
      logger.warn(
        `Social publishing skipped: product ${record.id} has no images yet`,
      )
      return
    }

    await publishProductToSocial({
      product: {
        id: record.id,
        title: record.title,
        description: record.description,
        handle: record.handle,
        imageUrls,
      },
      social,
      fileService: container.resolve(Modules.FILE) as any,
      fetchImpl: fetch as any,
      logger,
      pageId,
      instagramUserId,
      accessToken,
      storefrontUrl,
      telegram: token && chatId ? { token, chatId } : undefined,
    })
  } catch (error) {
    logger.error(
      `Social publishing failed for product ${data.id}: ${
        error instanceof Error ? error.message : String(error)
      }`,
    )
  }
}

export const config: SubscriberConfig = {
  event: ["product.created", "product.updated"],
}
