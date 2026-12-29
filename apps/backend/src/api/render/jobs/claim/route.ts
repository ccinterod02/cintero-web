import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { productModels } from "../../worker"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  await productModels(req).failAbandoned()
  const job = await productModels(req).claim()
  if (!job) {
    res.sendStatus(204)
    return
  }
  res.json({
    id: job.id,
    lease: job.lease,
    parts: job.parts.map(({ id, material }) => ({ id, material })),
    combinations: job.combinations,
    views: job.views,
    done: Object.keys(job.photos),
    model: true,
    model_done: Boolean(job.model_file),
  })
}
