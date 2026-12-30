import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { reportFailedRender } from "../../../../../lib/product-model-results"
import { answer, leaseOf, productModels } from "../../../worker"

export const FailJob = z.object({
  error: z.string().max(2000),
  permanent: z.boolean(),
})

export const POST = async (
  req: MedusaRequest<z.infer<typeof FailJob>>,
  res: MedusaResponse,
) => {
  const { error, permanent } = req.validatedBody
  const job = await productModels(req).fail(
    req.params.id,
    leaseOf(req),
    error,
    permanent,
  )
  if (job?.status === "failed") await reportFailedRender(req.scope, job)
  answer(res, job)
}
