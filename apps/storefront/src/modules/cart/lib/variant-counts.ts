import { listProducts } from "@lib/data/products"
import type { HttpTypes } from "@medusajs/types"

export type VariantCounts = Record<string, number>

type CartLike = HttpTypes.StoreCart | HttpTypes.StoreOrder

export async function loadVariantCounts(
  cart: CartLike,
): Promise<VariantCounts> {
  const productIds = [
    ...new Set(
      (cart.items ?? []).flatMap((item) =>
        item.product_id ? [item.product_id] : [],
      ),
    ),
  ]

  if (!productIds.length || !cart.region_id) {
    return {}
  }

  try {
    const { response } = await listProducts({
      regionId: cart.region_id,
      queryParams: {
        id: productIds,
        limit: productIds.length,
        fields: "id,*variants",
      },
    })

    return Object.fromEntries(
      response.products.map((product) => [
        product.id,
        product.variants?.length ?? 0,
      ]),
    )
  } catch {
    return {}
  }
}
