import type { MedusaRequest } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { PRODUCT_MODEL_MODULE } from "../../../modules/product-model"
import {
  expectedPhotos,
  type RenderJob,
} from "../../../modules/product-model/service"
import type ProductModelModuleService from "../../../modules/product-model/service"

export const productModels = (req: MedusaRequest) =>
  req.scope.resolve<ProductModelModuleService>(PRODUCT_MODEL_MODULE)

export const modelOfProduct = async (
  req: MedusaRequest,
): Promise<RenderJob> => {
  const job = await productModels(req).ofProduct(req.params.product_id)
  if (!job) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "This product was not created from a 3D model",
    )
  }
  return job
}

export const describeModel = (job: RenderJob) => ({
  status: job.status,
  error: job.error,
  photos: Object.keys(job.photos).length,
  total: expectedPhotos(job).length,
  viewer: job.viewer,
  applied: Boolean(job.applied_at),
})
