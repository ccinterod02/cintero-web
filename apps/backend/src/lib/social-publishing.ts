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
  instagramGetAccountId,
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
  markSkipped: (id: string, error: string) => Promise<unknown>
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
  instagram?: { accessToken: string }
  facebook?: { pageId: string; accessToken: string }
  storefrontUrl: string
  telegram?: { token: string; chatId: string }
  sleep?: MetaGraphConfig["sleep"]
}

type Context = SocialPublishingInput & {
  renditions: SocialRenditions
}

type ChannelAccess = {
  accountId: () => Promise<string>
  graph: MetaGraphConfig
}

type Publication = {
  channel: SocialChannel
  kind: SocialKind
  run: (
    context: Context,
    access: ChannelAccess,
    row: PublicationRow,
  ) => Promise<string>
}

const publishInstagramContainer = async (
  context: Context,
  access: ChannelAccess,
  row: PublicationRow,
  containerId: string,
): Promise<string> => {
  await context.social.markPublishing(row.id, containerId)
  await instagramWaitForContainer(access.graph, containerId)
  return instagramPublishContainer(
    access.graph,
    await access.accountId(),
    containerId,
  )
}

const instagramPost: Publication = {
  channel: "instagram",
  kind: "post",
  run: async (context, access, row) => {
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
          access.graph,
          await access.accountId(),
          url,
        )
        await instagramWaitForContainer(access.graph, childId)
        childIds.push(childId)
      }
      containerId = await instagramCreateCarouselContainer(
        access.graph,
        await access.accountId(),
        { childIds, caption },
      )
    } else {
      containerId = await instagramCreateImageContainer(
        access.graph,
        await access.accountId(),
        { imageUrl: feed[0], caption },
      )
    }
    return publishInstagramContainer(context, access, row, containerId)
  },
}

const instagramStory: Publication = {
  channel: "instagram",
  kind: "story",
  run: async (context, access, row) =>
    publishInstagramContainer(
      context,
      access,
      row,
      await instagramCreateStoryContainer(
        access.graph,
        await access.accountId(),
        context.renditions.story,
      ),
    ),
}

const facebookPost: Publication = {
  channel: "facebook",
  kind: "post",
  run: async (context, access, row) => {
    const message = buildFacebookMessage(context.product, context.storefrontUrl)
    const { feed } = context.renditions
    if (feed.length >= 2) {
      const photoIds: string[] = []
      for (const url of feed) {
        photoIds.push(
          await facebookUploadPhoto(
            access.graph,
            await access.accountId(),
            url,
          ),
        )
      }
      await context.social.markPublishing(row.id, photoIds.join(","))
      return facebookPublishMultiPhotoPost(
        access.graph,
        await access.accountId(),
        {
          photoIds,
          message,
        },
      )
    }
    await context.social.markPublishing(row.id, "")
    return facebookPublishPhotoPost(access.graph, await access.accountId(), {
      url: feed[0],
      message,
    })
  },
}

const facebookStory: Publication = {
  channel: "facebook",
  kind: "story",
  run: async (context, access, row) => {
    const photoId = await facebookUploadPhoto(
      access.graph,
      await access.accountId(),
      context.renditions.story,
    )
    await context.social.markPublishing(row.id, photoId)
    return facebookPublishPhotoStory(
      access.graph,
      await access.accountId(),
      photoId,
    )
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

const once = (load: () => Promise<string>): (() => Promise<string>) => {
  let value: Promise<string> | undefined
  return () => (value ??= load())
}

const channelAccess = (
  input: SocialPublishingInput,
): Partial<Record<SocialChannel, ChannelAccess>> => {
  const graph = (accessToken: string): MetaGraphConfig => ({
    fetchImpl: input.fetchImpl,
    accessToken,
    sleep: input.sleep,
  })
  const access: Partial<Record<SocialChannel, ChannelAccess>> = {}
  if (input.instagram) {
    const instagramGraph = graph(input.instagram.accessToken)
    access.instagram = {
      accountId: once(() => instagramGetAccountId(instagramGraph)),
      graph: instagramGraph,
    }
  }
  if (input.facebook) {
    const { pageId, accessToken } = input.facebook
    access.facebook = {
      accountId: async () => pageId,
      graph: graph(accessToken),
    }
  }
  return access
}

export const publishProductToSocial = async (
  input: SocialPublishingInput,
): Promise<void> => {
  const access = channelAccess(input)
  const claimed: {
    publication: Publication
    row: PublicationRow
    access: ChannelAccess
  }[] = []
  for (const publication of PUBLICATIONS) {
    const row = await input.social.claimPublication({
      product_id: input.product.id,
      channel: publication.channel,
      kind: publication.kind,
    })
    if (!row) continue
    const channelAccess = access[publication.channel]
    if (channelAccess) {
      claimed.push({ publication, row, access: channelAccess })
      continue
    }
    try {
      await input.social.markSkipped(
        row.id,
        `${publication.channel} is not configured`,
      )
    } catch (error) {
      input.logger.error(
        `Social publication ${row.id} could not be marked skipped: ${describeError(error)}`,
      )
    }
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

  const context: Context = { ...input, renditions }

  for (const { publication, row, access: channelAccess } of claimed) {
    let externalId: string
    try {
      externalId = await publication.run(context, channelAccess, row)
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
