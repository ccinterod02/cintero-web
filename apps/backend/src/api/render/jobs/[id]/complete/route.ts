import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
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
) =>
  answer(
    res,
    await productModels(req).complete(
      req.params.id,
      leaseOf(req),
      req.validatedBody.size,
    ),
  )
