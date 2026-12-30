import { createReadStream } from "node:fs"
import { stat } from "node:fs/promises"
import { pipeline } from "node:stream/promises"
import type {
  MedusaResponse,
  MedusaStoreRequest,
} from "@medusajs/framework/http"
import { modelFilePath } from "../../../../../lib/product-model-files"
import { modelVersion, shopModel } from "../../../../../lib/shop-model"

export const GET = async (req: MedusaStoreRequest, res: MedusaResponse) => {
  const model = await shopModel(req)
  const path = modelFilePath(model.id, model.model_file)
  res.setHeader("content-type", "model/gltf-binary")
  res.setHeader("etag", `"${modelVersion(model)}"`)
  res.setHeader("content-length", (await stat(path)).size)
  try {
    await pipeline(createReadStream(path), res)
  } catch (error) {
    const { code } = error as NodeJS.ErrnoException
    if (code !== "ERR_STREAM_PREMATURE_CLOSE") throw error
  }
}
