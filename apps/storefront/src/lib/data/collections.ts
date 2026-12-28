import { sdk } from "@lib/config"
import type { HttpTypes } from "@medusajs/types"
import { getCacheOptions } from "./cookies"

export const getCollectionByHandle = async (
  handle: string,
): Promise<HttpTypes.StoreCollection | undefined> => {
  const { collections } = await sdk.client.fetch<{
    collections: HttpTypes.StoreCollection[]
  }>("/store/collections", {
    query: { handle, fields: "id,metadata", limit: 1 },
    next: await getCacheOptions("collections"),
    cache: "force-cache",
  })

  return collections[0]
}
