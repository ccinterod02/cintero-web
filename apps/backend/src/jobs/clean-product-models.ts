import type { MedusaContainer } from "@medusajs/framework/types"
import { abandonedFolders, removeModelFiles } from "../lib/product-model-files"
import { PRODUCT_MODEL_MODULE } from "../modules/product-model"
import type ProductModelModuleService from "../modules/product-model/service"

export default async function cleanProductModels(container: MedusaContainer) {
  const folders = await abandonedFolders()
  if (folders.length === 0) return
  const jobs = await container
    .resolve<ProductModelModuleService>(PRODUCT_MODEL_MODULE)
    .listProductModels({ id: folders }, { select: ["id"], take: null })
  const known = new Set(jobs.map(({ id }) => id))
  for (const folder of folders) {
    if (!known.has(folder)) await removeModelFiles(folder)
  }
}

export const config = {
  name: "clean-product-models",
  schedule: "30 4 * * *",
}
