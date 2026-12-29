import { readFile } from "node:fs/promises"
import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import {
  batchVariantImagesWorkflow,
  updateProductVariantsWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import { PRODUCT_MODEL_MODULE } from "../modules/product-model"
import {
  VIEWS,
  photoKey,
  type RenderJob,
  type Size,
} from "../modules/product-model/service"
import type ProductModelModuleService from "../modules/product-model/service"
import { reportError } from "./error-reporting"
import { modelFilePath } from "./product-model-files"
import { sendTelegramMessage } from "./telegram"

type ProductRecord = {
  id: string
  title: string
  handle: string
  status: string
  thumbnail: string | null
  images: { id: string; url: string; rank: number }[]
  variants: { id: string; height: number | null }[]
}

const readProduct = async (
  container: MedusaContainer,
  id: string,
): Promise<ProductRecord | undefined> => {
  const { data } = await container
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({
      entity: "product",
      fields: [
        "id",
        "title",
        "handle",
        "status",
        "thumbnail",
        "images.id",
        "images.url",
        "images.rank",
        "variants.id",
        "variants.height",
      ],
      filters: { id },
    })
  return data[0] as unknown as ProductRecord | undefined
}

const tellOwner = async (
  container: MedusaContainer,
  productId: string,
  lines: string[],
) => {
  const token = process.env.TELEGRAM_BOT_TOKEN
  const chatId = process.env.TELEGRAM_CHAT_ID
  if (!token || !chatId) return
  const adminUrl = process.env.MEDUSA_ADMIN_URL
  const link = adminUrl ? ["", `${adminUrl}/products/${productId}`] : []
  try {
    await sendTelegramMessage(fetch, {
      token,
      chatId,
      text: [...lines, ...link].join("\n"),
    })
  } catch (error) {
    reportError(error, "Telegram render alert")
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .error(`Telegram render alert failed for product ${productId}`)
  }
}

export const reportFailedRender = async (
  container: MedusaContainer,
  job: RenderJob,
) => {
  const product = await readProduct(container, job.product_id)
  if (!product) return
  await tellOwner(container, job.product_id, [
    `No se han podido hacer las fotos: ${product.title}`,
    job.error ?? "",
  ])
}

const LONGEST_SLUG = 60

const slugOf = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[^a-zA-Z0-9 ]/g, "")
    .trim()
    .replace(/ +/g, "-")
    .toLowerCase()
    .slice(0, LONGEST_SLUG)

const publishPhotos = async (
  container: MedusaContainer,
  job: RenderJob,
  product: ProductRecord,
  created: string[],
) => {
  const published: { url: string; combination: string }[] = []
  for (const { id, name } of job.combinations) {
    for (const view of VIEWS) {
      const file = job.photos[photoKey(id, view)]
      const earlier = product.images.find(({ url }) => url.endsWith(file))
      if (earlier) {
        published.push({ url: earlier.url, combination: id })
        continue
      }
      const content = await readFile(modelFilePath(job.id, file))
      const [saved] = await container.resolve(Modules.FILE).createFiles([
        {
          filename: `${product.handle}-${slugOf(name)}-${view}-${file}`,
          mimeType: "image/jpeg",
          content: content.toString("base64"),
          access: "public",
        },
      ])
      created.push(saved.id)
      published.push({ url: saved.url, combination: id })
    }
  }
  return published
}

const centimetres = (millimetres: number) => Math.round(millimetres) / 10

const measured = (height: number, size: Size) => {
  const scale = (height * 10) / size.height
  return {
    width: centimetres(size.width * scale),
    length: centimetres(size.depth * scale),
  }
}

const addPhotos = async (
  container: MedusaContainer,
  job: RenderJob,
  before: ProductRecord,
  created: string[],
) => {
  const photos = await publishPhotos(container, job, before, created)
  const product = await readProduct(container, before.id)
  if (!product) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "The product was deleted before its photos were added",
    )
  }
  const existing = [...product.images].sort((a, b) => a.rank - b.rank)
  const known = new Set(existing.map(({ url }) => url))
  await updateProductsWorkflow(container).run({
    input: {
      products: [
        {
          id: product.id,
          images: [
            ...existing.map(({ id, url }) => ({ id, url })),
            ...photos
              .filter(({ url }) => !known.has(url))
              .map(({ url }) => ({ url })),
          ],
          thumbnail: product.thumbnail ?? photos[0].url,
        },
      ],
    },
  })
  return photos
}

const applyResults = async (
  container: MedusaContainer,
  job: RenderJob,
  product: ProductRecord,
) => {
  const created: string[] = []
  const photos = await addPhotos(container, job, product, created).catch(
    async (error) => {
      await container.resolve(Modules.FILE).deleteFiles(created)
      throw error
    },
  )
  const updated = await readProduct(container, product.id)
  const imageIds = new Map(updated!.images.map(({ id, url }) => [url, id]))
  const variants = new Map(
    product.variants.map((variant) => [variant.id, variant]),
  )
  for (const { id, variant_ids } of job.combinations) {
    const add = photos
      .filter(({ combination }) => combination === id)
      .map(({ url }) => imageIds.get(url)!)
    for (const variantId of variant_ids.filter((key) => variants.has(key))) {
      await container
        .resolve(Modules.PRODUCT)
        .removeImageFromVariant(
          add.map((image_id) => ({ image_id, variant_id: variantId })),
        )
      await batchVariantImagesWorkflow(container).run({
        input: { variant_id: variantId, add },
      })
    }
  }
  const sized = product.variants.filter(({ height }) => height)
  if (sized.length > 0) {
    await updateProductVariantsWorkflow(container).run({
      input: {
        product_variants: sized.map(({ id, height }) => ({
          id,
          ...measured(height!, job.size!),
        })),
      },
    })
  }
  await container
    .resolve<ProductModelModuleService>(PRODUCT_MODEL_MODULE)
    .markApplied(job.id)
  return photos.length
}

export const deliverResults = async (
  container: MedusaContainer,
  { product_id }: RenderJob,
  { approved = false, resumed = false } = {},
) =>
  container
    .resolve(Modules.LOCKING)
    .execute(`product-model-${product_id}`, async () => {
      const job = await container
        .resolve<ProductModelModuleService>(PRODUCT_MODEL_MODULE)
        .ofProduct(product_id)
      const product = await readProduct(container, product_id)
      if (!job || !product || job.applied_at) return
      if (job.status !== "ready") {
        throw new MedusaError(
          MedusaError.Types.CONFLICT,
          "The photos are not ready yet",
        )
      }
      if (product.status === "published" && !approved) {
        if (resumed) return
        await tellOwner(container, product_id, [
          `Fotos listas: ${product.title}`,
          "El producto ya está publicado: revísalas y añádelas desde su ficha",
        ])
        return
      }
      const count = await applyResults(container, job, product)
      if (!approved) {
        await tellOwner(container, product_id, [
          `Fotos listas: ${product.title}`,
          `${count} fotos añadidas al borrador`,
        ])
      }
    })

export const resumeDeliveries = async (container: MedusaContainer) => {
  const jobs = await container
    .resolve<ProductModelModuleService>(PRODUCT_MODEL_MODULE)
    .undelivered()
  for (const job of jobs) {
    try {
      await deliverResults(container, job, { resumed: true })
    } catch (error) {
      reportError(error, "Render delivery")
      container
        .resolve(ContainerRegistrationKeys.LOGGER)
        .error(`The photos of product ${job.product_id} were not added`)
    }
  }
  return jobs.length > 0
}
