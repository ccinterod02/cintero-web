import { MedusaError } from "@medusajs/framework/utils"

export const GRAPH_API_VERSION = "v27.0"

const GRAPH_BASE_URL = `https://graph.facebook.com/${GRAPH_API_VERSION}`
const DEFAULT_TIMEOUT_MS = 30000
const DEFAULT_MAX_POLL_ATTEMPTS = 30
const DEFAULT_POLL_INTERVAL_MS = 10000

export type GraphFetchImpl = (
  url: string,
  init: {
    method: string
    headers: Record<string, string>
    body?: string
    signal?: AbortSignal
  },
) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>

export type MetaGraphConfig = {
  fetchImpl: GraphFetchImpl
  accessToken: string
  sleep?: (ms: number) => Promise<void>
  maxPollAttempts?: number
  pollIntervalMs?: number
  timeoutMs?: number
}

export class MetaGraphError extends MedusaError {
  readonly uncertain: boolean

  constructor(message: string, uncertain: boolean) {
    super(MedusaError.Types.UNEXPECTED_STATE, message)
    this.name = "MetaGraphError"
    this.uncertain = uncertain
  }
}

type GraphErrorBody = {
  error?: { message?: unknown; code?: unknown; type?: unknown }
}

const redact = (text: string, token: string): string =>
  token ? text.split(token).join("[redacted]") : text

const describeGraphError = (body: unknown, token: string): string => {
  const error = (body as GraphErrorBody | null)?.error
  if (!error) return ""
  const parts = [error.type, error.code, error.message]
    .filter((part) => part !== undefined && part !== null && part !== "")
    .map(String)
  return parts.length ? `: ${redact(parts.join(" "), token)}` : ""
}

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms))

const request = async (
  config: MetaGraphConfig,
  method: "GET" | "POST",
  path: string,
  body: Record<string, unknown> | undefined,
  publishes: boolean,
): Promise<Record<string, unknown>> => {
  const headers: Record<string, string> = {
    authorization: `Bearer ${config.accessToken}`,
  }
  if (body !== undefined) headers["content-type"] = "application/json"
  const label = `${method} ${path.split("?")[0]}`

  let response: Awaited<ReturnType<GraphFetchImpl>>
  try {
    response = await config.fetchImpl(`${GRAPH_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(config.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    })
  } catch {
    throw new MetaGraphError(
      `Meta Graph ${label} failed: network error or timeout`,
      publishes,
    )
  }

  let parsed: unknown = {}
  try {
    parsed = await response.json()
  } catch {
    parsed = {}
  }

  if (!response.ok) {
    throw new MetaGraphError(
      `Meta Graph ${label} failed with status ${response.status}${describeGraphError(parsed, config.accessToken)}`,
      publishes && response.status >= 500,
    )
  }
  return (parsed ?? {}) as Record<string, unknown>
}

const requireId = (
  result: Record<string, unknown>,
  field: string,
  label: string,
  publishes: boolean,
): string => {
  const value = result[field]
  if (typeof value !== "string" || value === "") {
    throw new MetaGraphError(
      `Meta Graph ${label} returned no ${field}`,
      publishes,
    )
  }
  return value
}

export const instagramCreateImageContainer = async (
  config: MetaGraphConfig,
  igUserId: string,
  { imageUrl, caption }: { imageUrl: string; caption: string },
): Promise<string> =>
  requireId(
    await request(
      config,
      "POST",
      `/${igUserId}/media`,
      { image_url: imageUrl, caption },
      false,
    ),
    "id",
    "image container",
    false,
  )

export const instagramCreateCarouselItem = async (
  config: MetaGraphConfig,
  igUserId: string,
  imageUrl: string,
): Promise<string> =>
  requireId(
    await request(
      config,
      "POST",
      `/${igUserId}/media`,
      { image_url: imageUrl, is_carousel_item: true },
      false,
    ),
    "id",
    "carousel item",
    false,
  )

export const instagramCreateCarouselContainer = async (
  config: MetaGraphConfig,
  igUserId: string,
  { childIds, caption }: { childIds: string[]; caption: string },
): Promise<string> =>
  requireId(
    await request(
      config,
      "POST",
      `/${igUserId}/media`,
      { media_type: "CAROUSEL", children: childIds.join(","), caption },
      false,
    ),
    "id",
    "carousel container",
    false,
  )

export const instagramCreateStoryContainer = async (
  config: MetaGraphConfig,
  igUserId: string,
  imageUrl: string,
): Promise<string> =>
  requireId(
    await request(
      config,
      "POST",
      `/${igUserId}/media`,
      { image_url: imageUrl, media_type: "STORIES" },
      false,
    ),
    "id",
    "story container",
    false,
  )

export const instagramWaitForContainer = async (
  config: MetaGraphConfig,
  containerId: string,
): Promise<void> => {
  const attempts = config.maxPollAttempts ?? DEFAULT_MAX_POLL_ATTEMPTS
  const interval = config.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS
  const sleep = config.sleep ?? defaultSleep
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const result = await request(
      config,
      "GET",
      `/${containerId}?fields=status_code`,
      undefined,
      false,
    )
    const status = result.status_code
    if (status === "FINISHED") return
    if (status === "ERROR" || status === "EXPIRED") {
      throw new MetaGraphError(
        `Instagram container ${containerId} ended with status ${status}`,
        false,
      )
    }
    if (attempt < attempts) await sleep(interval)
  }
  throw new MetaGraphError(
    `Instagram container ${containerId} was not finished after ${attempts} attempts`,
    false,
  )
}

export const instagramPublishContainer = async (
  config: MetaGraphConfig,
  igUserId: string,
  containerId: string,
): Promise<string> =>
  requireId(
    await request(
      config,
      "POST",
      `/${igUserId}/media_publish`,
      { creation_id: containerId },
      true,
    ),
    "id",
    "media_publish",
    true,
  )

export const instagramGetAccountId = async (
  config: MetaGraphConfig,
): Promise<string> => {
  const result = await request(
    config,
    "GET",
    "/me/assigned_instagram_accounts?fields=id,username",
    undefined,
    false,
  )
  const accounts = Array.isArray(result.data) ? result.data : []
  if (accounts.length !== 1) {
    throw new MetaGraphError(
      accounts.length === 0
        ? "Meta Graph token has no Instagram account assigned"
        : `Meta Graph token has ${accounts.length} Instagram accounts assigned, expected one`,
      false,
    )
  }
  return requireId(
    (accounts[0] ?? {}) as Record<string, unknown>,
    "id",
    "assigned Instagram account",
    false,
  )
}

export const facebookUploadPhoto = async (
  config: MetaGraphConfig,
  pageId: string,
  url: string,
): Promise<string> =>
  requireId(
    await request(
      config,
      "POST",
      `/${pageId}/photos`,
      { url, published: false },
      false,
    ),
    "id",
    "photo upload",
    false,
  )

export const facebookPublishPhotoPost = async (
  config: MetaGraphConfig,
  pageId: string,
  { url, message }: { url: string; message: string },
): Promise<string> => {
  const result = await request(
    config,
    "POST",
    `/${pageId}/photos`,
    { url, caption: message },
    true,
  )
  const postId = result.post_id
  return typeof postId === "string" && postId !== ""
    ? postId
    : requireId(result, "id", "photo post", true)
}

export const facebookPublishMultiPhotoPost = async (
  config: MetaGraphConfig,
  pageId: string,
  { photoIds, message }: { photoIds: string[]; message: string },
): Promise<string> =>
  requireId(
    await request(
      config,
      "POST",
      `/${pageId}/feed`,
      {
        message,
        attached_media: photoIds.map((id) => ({ media_fbid: id })),
      },
      true,
    ),
    "id",
    "feed post",
    true,
  )

export const facebookPublishPhotoStory = async (
  config: MetaGraphConfig,
  pageId: string,
  photoId: string,
): Promise<string> => {
  const result = await request(
    config,
    "POST",
    `/${pageId}/photo_stories`,
    { photo_id: photoId },
    true,
  )
  if (result.success !== true) {
    throw new MetaGraphError("Meta Graph photo story was not confirmed", true)
  }
  return requireId(result, "post_id", "photo story", true)
}
