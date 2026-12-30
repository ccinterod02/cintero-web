import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { reportError } from "../lib/error-reporting"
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
    if (known.has(folder)) continue
    try {
      await removeModelFiles(folder)
    } catch (error) {
      reportError(error, "Model files cleanup")
      container
        .resolve(ContainerRegistrationKeys.LOGGER)
        .error(`The files of ${folder} could not be deleted`)
    }
  }
}

export const config = {
  name: "clean-product-models",
  schedule: "30 4 * * *",
}
