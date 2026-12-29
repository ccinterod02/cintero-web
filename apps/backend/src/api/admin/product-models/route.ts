import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { createProductModelWorkflow } from "../../../workflows/create-product-model"

const text = (longest: number) => z.string().trim().min(1).max(longest)

export const CreateProductModel = z.object({
  title: text(120),
  parts: z
    .array(z.object({ file: z.string(), material: text(60) }))
    .min(1)
    .max(20),
  combinations: z
    .array(
      z.object({ name: text(500), colors: z.record(z.string(), z.string()) }),
    )
    .min(1)
    .max(40),
  sizes: z
    .array(
      z.object({
        height: z.number().positive().max(100),
        price: z.number().positive().max(100000),
      }),
    )
    .min(1)
    .max(6),
  viewer: z.boolean().default(true),
})

export const POST = async (
  req: AuthenticatedMedusaRequest<z.infer<typeof CreateProductModel>>,
  res: MedusaResponse,
) => {
  const { result } = await createProductModelWorkflow(req.scope).run({
    input: req.validatedBody,
  })
  res.status(201).json(result)
}
