import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { leaseOf, productModels, receiveFile } from "../../../../../worker"

export const PUT = (req: MedusaRequest, res: MedusaResponse) => {
  const { id, combination, view } = req.params
  return receiveFile(req, res, "photo", (file) =>
    productModels(req).recordPhoto(id, leaseOf(req), combination, view, file),
  )
}
