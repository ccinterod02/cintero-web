import { createHash, timingSafeEqual } from "node:crypto"
import { MedusaError } from "@medusajs/framework/utils"
import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  FileTooLarge,
  removeModelFile,
  saveModelFile,
  type FileKind,
} from "../../lib/product-model-files"
import { PRODUCT_MODEL_MODULE } from "../../modules/product-model"
import type ProductModelModuleService from "../../modules/product-model/service"
import type { Delivery } from "../../modules/product-model/service"

const MIN_SECRET_LENGTH = 32

const digest = (text: string) => createHash("sha256").update(text).digest()

export const onlyRenderWorker = (
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) => {
  const secret = process.env.RENDER_SECRET
  if (
    !secret ||
    secret.length < MIN_SECRET_LENGTH ||
    !timingSafeEqual(
      digest(req.get("authorization") ?? ""),
      digest(`Bearer ${secret}`),
    )
  ) {
    res.sendStatus(401)
    return
  }
  next()
}

export const productModels = (req: MedusaRequest) =>
  req.scope.resolve<ProductModelModuleService>(PRODUCT_MODEL_MODULE)

export const leaseOf = (req: MedusaRequest) => req.get("x-render-lease") ?? ""

export const answer = (res: MedusaResponse, held: unknown) => {
  res.sendStatus(held ? 204 : 409)
}

export const receiveFile = async (
  req: MedusaRequest,
  res: MedusaResponse,
  kind: FileKind,
  record: (file: string) => Promise<Delivery | null>,
) => {
  const job = await productModels(req).held(req.params.id, leaseOf(req))
  if (!job) return answer(res, false)
  let file: string
  try {
    file = await saveModelFile(job.id, kind, req)
  } catch (error) {
    if (!(error instanceof FileTooLarge)) throw error
    res.sendStatus(413)
    return
  }
  let delivery: Delivery | null
  try {
    delivery = await record(file)
  } catch (error) {
    if (MedusaError.isMedusaError(error)) await removeModelFile(job.id, file)
    throw error
  }
  const unused = delivery ? delivery.replaced : file
  if (unused) await removeModelFile(job.id, unused)
  answer(res, delivery)
}
