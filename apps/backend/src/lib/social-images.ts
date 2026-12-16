import { MedusaError } from "@medusajs/framework/utils"
import sharp from "sharp"

export const CREAM_BACKGROUND = "#F3EEE5"
export const MAX_FEED_IMAGES = 10
export const MAX_RENDITION_BYTES = 8 * 1024 * 1024

const FEED_SIZE = { width: 1080, height: 1350 }
const STORY_SIZE = { width: 1080, height: 1920 }
const JPEG_QUALITY = 85

export type ImageFetchImpl = (url: string) => Promise<{
  ok: boolean
  status: number
  headers: { get: (name: string) => string | null }
  arrayBuffer: () => Promise<ArrayBuffer>
}>

export type SocialFileService = {
  createFiles: (
    data: {
      filename: string
      mimeType: string
      content: string
      access: "public"
    }[],
  ) => Promise<{ id: string; url: string }[]>
}

export type SocialRenditionsInput = {
  fetchImpl: ImageFetchImpl
  fileService: SocialFileService
  productId: string
  imageUrls: string[]
}

export type SocialRenditions = {
  feed: string[]
  story: string
}

const notAnImage = (url: string) =>
  new MedusaError(
    MedusaError.Types.INVALID_DATA,
    `Response for ${url} is not an image`,
  )

const download = async (
  fetchImpl: ImageFetchImpl,
  url: string,
): Promise<Buffer> => {
  let response
  try {
    response = await fetchImpl(url)
  } catch (error) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Download of ${url} failed: ${(error as Error).message}`,
    )
  }
  if (!response.ok) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Download of ${url} failed with status ${response.status}`,
    )
  }
  const contentType = response.headers.get("content-type") ?? ""
  if (!contentType.toLowerCase().startsWith("image/")) {
    throw notAnImage(url)
  }
  return Buffer.from(await response.arrayBuffer())
}

const render = async (
  source: Buffer,
  size: { width: number; height: number },
  url: string,
): Promise<Buffer> => {
  try {
    return await sharp(source)
      .rotate()
      .resize({
        ...size,
        fit: "contain",
        background: CREAM_BACKGROUND,
      })
      .flatten({ background: CREAM_BACKGROUND })
      .jpeg({ quality: JPEG_QUALITY })
      .toBuffer()
  } catch {
    throw notAnImage(url)
  }
}

export const uploadSocialRenditions = async ({
  fetchImpl,
  fileService,
  productId,
  imageUrls,
}: SocialRenditionsInput): Promise<SocialRenditions> => {
  if (imageUrls.length === 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Product ${productId} has no images to publish`,
    )
  }
  const urls = imageUrls.slice(0, MAX_FEED_IMAGES)
  const sources = await Promise.all(urls.map((url) => download(fetchImpl, url)))

  const feedFiles = await Promise.all(
    sources.map(async (source, index) => ({
      filename: `social-${productId}-feed-${index + 1}.jpg`,
      content: await render(source, FEED_SIZE, urls[index]),
    })),
  )
  const storyFile = {
    filename: `social-${productId}-story.jpg`,
    content: await render(sources[0], STORY_SIZE, urls[0]),
  }

  const files = [...feedFiles, storyFile]
  for (const file of files) {
    if (file.content.length >= MAX_RENDITION_BYTES) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Rendition ${file.filename} exceeds ${MAX_RENDITION_BYTES} bytes`,
      )
    }
  }

  const uploaded = await fileService.createFiles(
    files.map((file) => ({
      filename: file.filename,
      mimeType: "image/jpeg",
      content: file.content.toString("binary"),
      access: "public" as const,
    })),
  )

  return {
    feed: uploaded.slice(0, feedFiles.length).map((file) => file.url),
    story: uploaded[feedFiles.length].url,
  }
}
