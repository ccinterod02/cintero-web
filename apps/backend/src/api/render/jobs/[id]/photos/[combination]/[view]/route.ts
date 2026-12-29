import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { photoKey } from "../../../../../../../modules/product-model/service"
import { leaseOf, productModels, receiveFile } from "../../../../../worker"

export const PUT = (req: MedusaRequest, res: MedusaResponse) => {
  const { id, combination, view } = req.params
  return receiveFile(
    req,
    res,
    "photo",
    (job) => job.photos[photoKey(combination, view)],
    (file) =>
      productModels(req).recordPhoto(id, leaseOf(req), combination, view, file),
  )
}
