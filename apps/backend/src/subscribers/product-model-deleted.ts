import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { removeModelFiles } from "../lib/product-model-files"
import { PRODUCT_MODEL_MODULE } from "../modules/product-model"
import type ProductModelModuleService from "../modules/product-model/service"

export default async function productModelDeletedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>): Promise<void> {
  const models =
    container.resolve<ProductModelModuleService>(PRODUCT_MODEL_MODULE)
  const job = await models.ofProduct(data.id)
  if (!job) return
  await models.deleteProductModels(job.id)
  await removeModelFiles(job.id)
}

export const config: SubscriberConfig = {
  event: "product.deleted",
}
