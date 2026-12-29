import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import {
  describeModel,
  modelOfProduct,
  productModels,
} from "../../product-model"

export const POST = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) => {
  const { id } = await modelOfProduct(req)
  if (!(await productModels(req).retry(id))) {
    throw new MedusaError(
      MedusaError.Types.CONFLICT,
      "Only a failed render can be tried again",
    )
  }
  res.json(describeModel(await modelOfProduct(req)))
}
