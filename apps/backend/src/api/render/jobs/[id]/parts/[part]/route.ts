import { createReadStream } from "node:fs"
import { stat } from "node:fs/promises"
import { pipeline } from "node:stream/promises"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { modelFilePath } from "../../../../../../lib/product-model-files"
import { answer, leaseOf, productModels } from "../../../../worker"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const job = await productModels(req).held(req.params.id, leaseOf(req))
  if (!job) return answer(res, false)
  const part = job.parts.find(({ id }) => id === req.params.part)
  if (!part) {
    res.sendStatus(404)
    return
  }
  const path = modelFilePath(job.id, part.file)
  res.setHeader("content-type", "model/stl")
  res.setHeader("content-length", (await stat(path)).size)
  await pipeline(createReadStream(path), res)
}
