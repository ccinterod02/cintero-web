import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  reportFailedRender,
  resumeDeliveries,
} from "../../../../lib/product-model-results"
import { productModels } from "../../worker"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  for (const abandoned of await productModels(req).failAbandoned()) {
    await reportFailedRender(req.scope, abandoned)
  }
  const resumed = await resumeDeliveries(req.scope)
  const job = resumed ? null : await productModels(req).claim()
  if (!job) {
    res.sendStatus(204)
    return
  }
  res.json({
    id: job.id,
    lease: job.lease,
    parts: job.parts.map(({ id, material }) => ({ id, material })),
    combinations: job.combinations.map(({ id, materials }) => ({
      id,
      materials,
    })),
    views: job.views,
    done: Object.keys(job.photos),
    model: true,
    model_done: Boolean(job.model_file),
  })
}
