import type { ModelSize } from "./model-room"

export type Finishes = Record<string, { hex: string; roughness: number }>

export type ProductModel = {
  version: string
  size: ModelSize
  finishes: Record<string, Finishes>
}

export const modelUrl = (productId: string, { version }: ProductModel) =>
  `/api/product-models/${productId}/${version}`
