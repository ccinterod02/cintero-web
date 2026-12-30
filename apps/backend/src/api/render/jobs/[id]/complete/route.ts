import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { removeUnusedFiles } from "../../../../../lib/product-model-files"
import { deliverResults } from "../../../../../lib/product-model-results"
import { answer, leaseOf, productModels } from "../../../worker"

const millimetres = z.number().positive().finite()

export const CompleteJob = z.object({
  size: z.object({
    width: millimetres,
    depth: millimetres,
    height: millimetres,
  }),
})

export const POST = async (
  req: MedusaRequest<z.infer<typeof CompleteJob>>,
  res: MedusaResponse,
) => {
  const job = await productModels(req).complete(
    req.params.id,
    leaseOf(req),
    req.validatedBody.size,
  )
  if (job) {
    await removeUnusedFiles(job.id, [
      ...job.parts.map(({ file }) => file),
      ...Object.values(job.photos),
      job.model_file!,
    ])
    await deliverResults(req.scope, job)
  }
  answer(res, job)
}
