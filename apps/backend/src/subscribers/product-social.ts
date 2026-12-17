import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { SOCIAL_MODULE } from "../modules/social"
import { publishProductToSocial } from "../lib/social-publishing"
import { resolveInstagramToken } from "../lib/instagram-token"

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
  const instagramUserId = process.env.INSTAGRAM_USER_ID
  const instagramToken = process.env.INSTAGRAM_ACCESS_TOKEN
  const pageId = process.env.META_PAGE_ID
  const pageToken = process.env.META_PAGE_ACCESS_TOKEN
  const storefrontUrl = process.env.STOREFRONT_URL
  const instagramEnabled = Boolean(instagramUserId && instagramToken)
  const facebookEnabled = Boolean(pageId && pageToken)

  if (!storefrontUrl || (!instagramEnabled && !facebookEnabled)) {
    logger.warn(
      "Social publishing skipped: STOREFRONT_URL is not set, or neither Instagram (INSTAGRAM_USER_ID, INSTAGRAM_ACCESS_TOKEN) nor Facebook (META_PAGE_ID, META_PAGE_ACCESS_TOKEN) is configured",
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
      instagram: instagramEnabled
        ? {
            userId: instagramUserId!,
            accessToken: await resolveInstagramToken(social, instagramToken!),
          }
        : undefined,
      facebook: facebookEnabled
        ? { pageId: pageId!, accessToken: pageToken! }
        : undefined,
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
