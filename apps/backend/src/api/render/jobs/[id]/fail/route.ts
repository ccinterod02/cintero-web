import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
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
  answer(
    res,
    await productModels(req).fail(
      req.params.id,
      leaseOf(req),
      error,
      permanent,
    ),
  )
}
