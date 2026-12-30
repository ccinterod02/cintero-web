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
  MAX_REDELIVERIES,
  VIEWS,
  expectedPhotos,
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
  if (!token || !chatId) return true
  const adminUrl = process.env.MEDUSA_ADMIN_URL
  const link = adminUrl ? ["", `${adminUrl}/products/${productId}`] : []
  try {
    await sendTelegramMessage(fetch, {
      token,
      chatId,
      text: [...lines, ...link].join("\n"),
    })
    return true
  } catch (error) {
    reportError(error, "Telegram render alert")
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .error(`Telegram render alert failed for product ${productId}`)
    return false
  }
}

export const reportFailedRender = async (
  container: MedusaContainer,
  job: RenderJob,
) => {
  try {
    const product = await readProduct(container, job.product_id)
    if (!product) return
    const told = await tellOwner(container, job.product_id, [
      `No se han podido hacer las fotos: ${product.title}`,
      job.error ?? "",
    ])
    if (!told) return
    await container
      .resolve<ProductModelModuleService>(PRODUCT_MODEL_MODULE)
      .markNotified(job)
  } catch (error) {
    reportError(error, "Failed render notice")
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .error(`The owner was not told about product ${job.product_id}`)
  }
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
  approved: boolean,
) => {
  const photos = await publishPhotos(container, job, before, created)
  const product = await readProduct(container, before.id)
  if (!product) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "The product was deleted before its photos were added",
    )
  }
  if (product.status === "published" && !approved) return null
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

const forgetPhotos = async (container: MedusaContainer, created: string[]) => {
  try {
    await container.resolve(Modules.FILE).deleteFiles(created)
  } catch (error) {
    reportError(error, "Render photo cleanup")
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .error("Some photos that are not used could not be deleted")
  }
}

const applyResults = async (
  container: MedusaContainer,
  job: RenderJob,
  product: ProductRecord,
  approved: boolean,
) => {
  const created: string[] = []
  const photos = await addPhotos(
    container,
    job,
    product,
    created,
    approved,
  ).catch(async (error) => {
    await forgetPhotos(container, created)
    throw error
  })
  if (!photos) {
    await forgetPhotos(container, created)
    return false
  }
  const updated = await readProduct(container, product.id)
  const imageIds = new Map(updated!.images.map(({ id, url }) => [url, id]))
  const variants = new Set(updated!.variants.map(({ id }) => id))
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
  const sized = updated!.variants.filter(({ height }) => height)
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
  return true
}

export const deliverResults = async (
  container: MedusaContainer,
  { product_id }: RenderJob,
  { approved = false } = {},
) =>
  container
    .resolve(Modules.LOCKING)
    .execute(`product-model-${product_id}`, async () => {
      const models =
        container.resolve<ProductModelModuleService>(PRODUCT_MODEL_MODULE)
      const job = await models.ofProduct(product_id)
      const product = await readProduct(container, product_id)
      if (!job || !product) return
      if (job.status !== "ready") {
        throw new MedusaError(
          MedusaError.Types.CONFLICT,
          "The photos are not ready yet",
        )
      }
      const waiting = product.status === "published" && !approved
      const applied =
        Boolean(job.applied_at) ||
        (!waiting && (await applyResults(container, job, product, approved)))
      if (job.notified_at) return
      const told =
        approved ||
        (await tellOwner(container, product_id, [
          `Fotos listas: ${product.title}`,
          applied
            ? `${expectedPhotos(job).length} fotos añadidas al borrador`
            : "El producto ya está publicado: revísalas y añádelas desde su ficha",
        ]))
      if (told) await models.markNotified(job)
    })

const reportStuckDelivery = async (
  container: MedusaContainer,
  job: RenderJob,
) => {
  const product = await readProduct(container, job.product_id)
  if (!product) return
  await tellOwner(container, job.product_id, [
    `No se han podido añadir las fotos: ${product.title}`,
    "Las fotos están hechas: vuelve a intentarlo desde su ficha",
  ])
}

export const resumeDeliveries = async (container: MedusaContainer) => {
  const jobs = await container
    .resolve<ProductModelModuleService>(PRODUCT_MODEL_MODULE)
    .undelivered()
  for (const job of jobs) {
    if (job.status === "failed") {
      await reportFailedRender(container, job)
      continue
    }
    try {
      await deliverResults(container, job)
    } catch (error) {
      reportError(error, "Render delivery")
      container
        .resolve(ContainerRegistrationKeys.LOGGER)
        .error(`The photos of product ${job.product_id} were not added`)
      if (job.delivery_attempts >= MAX_REDELIVERIES) {
        await reportStuckDelivery(container, job)
      }
    }
  }
  return jobs.length > 0
}
