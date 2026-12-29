import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { answer, leaseOf, productModels } from "../../../worker"

export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  answer(res, await productModels(req).heartbeat(req.params.id, leaseOf(req)))
