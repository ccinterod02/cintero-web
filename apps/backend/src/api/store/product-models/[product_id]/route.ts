import type {
  MedusaResponse,
  MedusaStoreRequest,
} from "@medusajs/framework/http"
import { modelVersion, shopModel } from "../../../../lib/shop-model"

export const GET = async (req: MedusaStoreRequest, res: MedusaResponse) => {
  const model = await shopModel(req)
  const finishes = model.combinations.flatMap(({ variant_ids, materials }) => {
    const colors = Object.fromEntries(
      Object.entries(materials).map(([name, { hex, roughness }]) => [
        name,
        { hex: `#${hex}`, roughness },
      ]),
    )
    return variant_ids.map((id) => [id, colors])
  })
  res.json({
    model: {
      version: modelVersion(model),
      size: model.size,
      finishes: Object.fromEntries(finishes),
    },
  })
}
