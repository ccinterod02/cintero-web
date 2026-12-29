import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { leaseOf, productModels, receiveFile } from "../../../worker"

export const PUT = (req: MedusaRequest, res: MedusaResponse) =>
  receiveFile(req, res, "model", (file) =>
    productModels(req).recordModel(req.params.id, leaseOf(req), file),
  )
