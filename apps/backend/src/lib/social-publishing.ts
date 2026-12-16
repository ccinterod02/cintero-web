import {
  MetaGraphError,
  facebookPublishMultiPhotoPost,
  facebookPublishPhotoPost,
  facebookPublishPhotoStory,
  facebookUploadPhoto,
  instagramCreateCarouselContainer,
  instagramCreateCarouselItem,
  instagramCreateImageContainer,
  instagramCreateStoryContainer,
  instagramPublishContainer,
  instagramWaitForContainer,
  type GraphFetchImpl,
  type MetaGraphConfig,
} from "./meta-graph"
import { buildFacebookMessage, buildInstagramCaption } from "./social-caption"
import {
  uploadSocialRenditions,
  type ImageFetchImpl,
  type SocialFileService,
  type SocialRenditions,
} from "./social-images"
import { sendTelegramMessage, type FetchImpl } from "./telegram"
import type { SocialChannel, SocialKind } from "../modules/social/service"

type PublicationRow = { id: string }

export type SocialProduct = {
  id: string
  title: string
  description?: string | null
  handle: string
  imageUrls: string[]
}

export type SocialPublishingService = {
  claimPublication: (input: {
    product_id: string
    channel: SocialChannel
    kind: SocialKind
  }) => Promise<PublicationRow | null>
  markPublishing: (id: string, containerId: string) => Promise<unknown>
  markPublished: (id: string, externalId: string) => Promise<unknown>
  markFailed: (id: string, error: string) => Promise<unknown>
  markUncertain: (id: string, error: string) => Promise<unknown>
}

export type SocialPublishingLogger = {
  warn: (message: string) => void
  error: (message: string) => void
}

export type SocialPublishingInput = {
  product: SocialProduct
  social: SocialPublishingService
  fileService: SocialFileService
  fetchImpl: GraphFetchImpl & ImageFetchImpl & FetchImpl
  logger: SocialPublishingLogger
  pageId: string
  instagramUserId: string
  accessToken: string
  storefrontUrl: string
  telegram?: { token: string; chatId: string }
  sleep?: MetaGraphConfig["sleep"]
}

type Context = SocialPublishingInput & {
  graph: MetaGraphConfig
  renditions: SocialRenditions
}

type Publication = {
  channel: SocialChannel
  kind: SocialKind
  run: (context: Context, row: PublicationRow) => Promise<string>
}

const publishInstagramContainer = async (
  context: Context,
  row: PublicationRow,
  containerId: string,
): Promise<string> => {
  await context.social.markPublishing(row.id, containerId)
  await instagramWaitForContainer(context.graph, containerId)
  return instagramPublishContainer(
    context.graph,
    context.instagramUserId,
    containerId,
  )
}

const instagramPost: Publication = {
  channel: "instagram",
  kind: "post",
  run: async (context, row) => {
    const caption = buildInstagramCaption(
      context.product,
      context.storefrontUrl,
    )
    const { feed } = context.renditions
    let containerId: string
    if (feed.length >= 2) {
      const childIds: string[] = []
      for (const url of feed) {
        const childId = await instagramCreateCarouselItem(
          context.graph,
          context.instagramUserId,
          url,
        )
        await instagramWaitForContainer(context.graph, childId)
        childIds.push(childId)
      }
      containerId = await instagramCreateCarouselContainer(
        context.graph,
        context.instagramUserId,
        { childIds, caption },
      )
    } else {
      containerId = await instagramCreateImageContainer(
        context.graph,
        context.instagramUserId,
        { imageUrl: feed[0], caption },
      )
    }
    return publishInstagramContainer(context, row, containerId)
  },
}

const instagramStory: Publication = {
  channel: "instagram",
  kind: "story",
  run: async (context, row) =>
    publishInstagramContainer(
      context,
      row,
      await instagramCreateStoryContainer(
        context.graph,
        context.instagramUserId,
        context.renditions.story,
      ),
    ),
}

const facebookPost: Publication = {
  channel: "facebook",
  kind: "post",
  run: async (context, row) => {
    const message = buildFacebookMessage(context.product, context.storefrontUrl)
    const { feed } = context.renditions
    if (feed.length >= 2) {
      const photoIds: string[] = []
      for (const url of feed) {
        photoIds.push(
          await facebookUploadPhoto(context.graph, context.pageId, url),
        )
      }
      await context.social.markPublishing(row.id, photoIds.join(","))
      return facebookPublishMultiPhotoPost(context.graph, context.pageId, {
        photoIds,
        message,
      })
    }
    await context.social.markPublishing(row.id, "")
    return facebookPublishPhotoPost(context.graph, context.pageId, {
      url: feed[0],
      message,
    })
  },
}

const facebookStory: Publication = {
  channel: "facebook",
  kind: "story",
  run: async (context, row) => {
    const photoId = await facebookUploadPhoto(
      context.graph,
      context.pageId,
      context.renditions.story,
    )
    await context.social.markPublishing(row.id, photoId)
    return facebookPublishPhotoStory(context.graph, context.pageId, photoId)
  },
}

const PUBLICATIONS = [
  instagramPost,
  instagramStory,
  facebookPost,
  facebookStory,
]

const describeError = (error: unknown): string =>
  error instanceof Error ? error.message : String(error)

const recordFailure = async (
  input: SocialPublishingInput,
  row: PublicationRow,
  publication: Pick<Publication, "channel" | "kind">,
  error: unknown,
  uncertain: boolean,
): Promise<void> => {
  const message = describeError(error)
  const status = uncertain ? "uncertain" : "failed"
  try {
    if (uncertain) {
      await input.social.markUncertain(row.id, message)
    } else {
      await input.social.markFailed(row.id, message)
    }
  } catch (markError) {
    input.logger.error(
      `Social publication ${row.id} could not be marked ${status}: ${describeError(markError)}`,
    )
  }
  input.logger.error(
    `Social publication ${publication.channel} ${publication.kind} for product ${input.product.id} ${status}: ${message}`,
  )
  if (!input.telegram) return
  try {
    await sendTelegramMessage(input.fetchImpl, {
      ...input.telegram,
      text: `Social publication ${status}\nProduct: ${input.product.title}\nChannel: ${publication.channel}\nKind: ${publication.kind}\nStatus: ${status}\nError: ${message}`,
    })
  } catch (alertError) {
    input.logger.error(
      `Social publication alert failed: ${describeError(alertError)}`,
    )
  }
}

export const publishProductToSocial = async (
  input: SocialPublishingInput,
): Promise<void> => {
  const claimed: { publication: Publication; row: PublicationRow }[] = []
  for (const publication of PUBLICATIONS) {
    const row = await input.social.claimPublication({
      product_id: input.product.id,
      channel: publication.channel,
      kind: publication.kind,
    })
    if (row) claimed.push({ publication, row })
  }
  if (claimed.length === 0) return

  let renditions: SocialRenditions
  try {
    renditions = await uploadSocialRenditions({
      fetchImpl: input.fetchImpl,
      fileService: input.fileService,
      productId: input.product.id,
      imageUrls: input.product.imageUrls,
    })
  } catch (error) {
    for (const { publication, row } of claimed) {
      await recordFailure(input, row, publication, error, false)
    }
    return
  }

  const context: Context = {
    ...input,
    renditions,
    graph: {
      fetchImpl: input.fetchImpl,
      accessToken: input.accessToken,
      sleep: input.sleep,
    },
  }

  for (const { publication, row } of claimed) {
    let externalId: string
    try {
      externalId = await publication.run(context, row)
    } catch (error) {
      await recordFailure(
        input,
        row,
        publication,
        error,
        error instanceof MetaGraphError && error.uncertain,
      )
      continue
    }
    try {
      await input.social.markPublished(row.id, externalId)
    } catch (error) {
      await recordFailure(input, row, publication, error, true)
    }
  }
}
