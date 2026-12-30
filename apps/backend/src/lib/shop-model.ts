import type { AuthenticatedMedusaRequest } from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"
import { PRODUCT_MODEL_MODULE } from "../modules/product-model"
import type { RenderJob, Size } from "../modules/product-model/service"
import type ProductModelModuleService from "../modules/product-model/service"

export type ShopModel = RenderJob & { model_file: string; size: Size }

type ShopRequest = Pick<AuthenticatedMedusaRequest, "params" | "scope"> & {
  publishable_key_context?: { sales_channel_ids: string[] }
}

const isShown = (job: RenderJob | null): job is ShopModel =>
  !!job?.viewer && job.status === "ready" && !!job.model_file && !!job.size

export const shopModel = async (req: ShopRequest): Promise<ShopModel> => {
  const { product_id } = req.params
  const { data } = await req.scope
    .resolve(ContainerRegistrationKeys.QUERY)
    .graph({
      entity: "product",
      fields: ["id", "status", "sales_channels.id"],
      filters: { id: product_id },
    })
  const product = data[0] as unknown as
    { status: string; sales_channels?: ({ id: string } | null)[] } | undefined
  const channels = req.publishable_key_context?.sales_channel_ids ?? []
  const sold =
    product?.status === "published" &&
    product.sales_channels?.some(
      (channel) => channel && channels.includes(channel.id),
    )
  const job = sold
    ? await req.scope
        .resolve<ProductModelModuleService>(PRODUCT_MODEL_MODULE)
        .ofProduct(product_id)
    : null
  if (!isShown(job)) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "This product has no 3D model",
    )
  }
  return job
}

export const modelVersion = ({ model_file }: ShopModel) =>
  model_file.replace(/^model-|\.glb$/g, "")
