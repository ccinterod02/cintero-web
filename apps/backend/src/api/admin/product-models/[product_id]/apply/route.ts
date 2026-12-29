import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { deliverResults } from "../../../../../lib/product-model-results"
import { describeModel, modelOfProduct } from "../../product-model"

export const POST = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) => {
  await deliverResults(req.scope, await modelOfProduct(req), { approved: true })
  res.json(describeModel(await modelOfProduct(req)))
}
