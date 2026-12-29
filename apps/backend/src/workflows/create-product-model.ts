import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
  generateEntityId,
} from "@medusajs/framework/utils"
import {
  StepResponse,
  WorkflowResponse,
  createStep,
  createWorkflow,
  transform,
} from "@medusajs/framework/workflows-sdk"
import { createProductsWorkflow } from "@medusajs/medusa/core-flows"
import {
  isUploaded,
  returnUploads,
  takeUploads,
} from "../lib/product-model-files"
import {
  draftProduct,
  planCombinations,
  type PlannedCombination,
  type ProductModelRequest,
} from "../lib/product-model-plan"
import { PRODUCT_MODEL_MODULE } from "../modules/product-model"
import type ProductModelModuleService from "../modules/product-model/service"

type Variant = { id: string; metadata?: Record<string, unknown> | null }

const planProductModelStep = createStep(
  "plan-product-model",
  async (request: ProductModelRequest, { container }) => {
    const combinations = planCombinations(request)
    for (const { file } of request.parts) {
      if (!(await isUploaded(file))) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `Upload the file ${file} first`,
        )
      }
    }
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const {
      data: [store],
    } = await query.graph({
      entity: "store",
      fields: ["default_sales_channel_id"],
    })
    const {
      data: [profile],
    } = await query.graph({ entity: "shipping_profile", fields: ["id"] })
    if (!store?.default_sales_channel_id || !profile) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        "The store needs a default sales channel and a shipping profile",
      )
    }
    return new StepResponse({
      id: generateEntityId(undefined, "pmodel"),
      combinations,
      product: draftProduct(
        request,
        combinations,
        store.default_sales_channel_id,
        profile.id,
      ),
    })
  },
)

const takeProductModelUploadsStep = createStep(
  "take-product-model-uploads",
  async ({ id, files }: { id: string; files: string[] }) => {
    await takeUploads(id, files)
    return new StepResponse(undefined, { id, files })
  },
  async (taken) => {
    if (taken) await returnUploads(taken.id, taken.files)
  },
)

const paintProductColorOptionsStep = createStep(
  "paint-product-color-options",
  async (
    input: { product_id: string; combinations: PlannedCombination[] },
    { container },
  ) => {
    const products = container.resolve(Modules.PRODUCT)
    const values = await products.listProductOptionValues({
      option: { products: { id: input.product_id } },
    } as never)
    for (const { name, hexes } of input.combinations) {
      const value = values.find((candidate) => candidate.value === name)
      if (!value) continue
      await products.updateProductOptionValues(value.id, {
        metadata: { hex: hexes[0], hexes },
      })
    }
    return new StepResponse(undefined)
  },
)

const enqueueProductModelStep = createStep(
  "enqueue-product-model",
  async (
    input: {
      id: string
      request: ProductModelRequest
      product_id: string
      combinations: PlannedCombination[]
      variants: Variant[]
    },
    { container },
  ) => {
    const models =
      container.resolve<ProductModelModuleService>(PRODUCT_MODEL_MODULE)
    await models.enqueue({
      id: input.id,
      product_id: input.product_id,
      parts: input.request.parts.map(({ file, material }, index) => ({
        id: `p${index}`,
        material,
        file,
      })),
      combinations: input.combinations.map(({ id, name, materials }) => ({
        id,
        name,
        materials,
        variant_ids: input.variants
          .filter(({ metadata }) => metadata?.combination === id)
          .map((variant) => variant.id),
      })),
      views: {},
      viewer: input.request.viewer,
    })
    return new StepResponse(undefined, input.id)
  },
  async (id, { container }) => {
    if (!id) return
    await container
      .resolve<ProductModelModuleService>(PRODUCT_MODEL_MODULE)
      .deleteProductModels(id)
  },
)

export const createProductModelWorkflow = createWorkflow(
  "create-product-model",
  (request: ProductModelRequest) => {
    const plan = planProductModelStep(request)
    takeProductModelUploadsStep(
      transform({ plan, request }, (data) => ({
        id: data.plan.id,
        files: data.request.parts.map(({ file }) => file),
      })),
    )
    const products = createProductsWorkflow.runAsStep({
      input: transform({ plan }, (data) => ({
        products: [data.plan.product as never],
      })),
    })
    const productId = transform({ products }, (data) => data.products[0].id)
    paintProductColorOptionsStep({
      product_id: productId,
      combinations: plan.combinations,
    })
    enqueueProductModelStep(
      transform({ plan, request, products }, (data) => ({
        id: data.plan.id,
        request: data.request,
        combinations: data.plan.combinations,
        product_id: data.products[0].id,
        variants: data.products[0].variants as Variant[],
      })),
    )
    return new WorkflowResponse({ product_id: productId })
  },
)
