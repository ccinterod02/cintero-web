"use server"

import { sdk } from "@lib/config"
import type { ProductModel } from "@modules/products/lib/product-model"
import { getCacheOptions } from "./cookies"

export async function getProductModel(
  productId: string,
): Promise<ProductModel | null> {
  const next = await getCacheOptions("products")
  try {
    const { model } = await sdk.client.fetch<{ model: ProductModel }>(
      `/store/product-models/${productId}`,
      { method: "GET", next, cache: "force-cache" },
    )
    return model
  } catch {
    return null
  }
}
