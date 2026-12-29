import { MedusaError } from "@medusajs/framework/utils"
import type { Combination } from "../modules/product-model/service"
import { FILAMENTS, type Filament } from "./filaments"

export type ProductModelRequest = {
  title: string
  parts: { file: string; material: string }[]
  combinations: { name: string; colors: Record<string, string> }[]
  sizes: { height: number; price: number }[]
  viewer: boolean
}

export type PlannedCombination = Omit<Combination, "variant_ids"> & {
  hexes: string[]
}

const COLOR = "Color"
const HEIGHT = "Altura"

const invalid = (message: string) =>
  new MedusaError(MedusaError.Types.INVALID_DATA, message)

const requireUnique = (values: unknown[], what: string) => {
  if (new Set(values).size !== values.length) {
    throw invalid(`Every ${what} must be different`)
  }
}

const filament = (slug: string | undefined, material: string): Filament => {
  const found = FILAMENTS.find((color) => color.slug === slug)
  if (!found) throw invalid(`Choose a colour from the palette for ${material}`)
  return found
}

export const heightLabel = (height: number) =>
  `${String(height).replace(".", ",")} cm`

export const planCombinations = ({
  parts,
  combinations,
  sizes,
}: ProductModelRequest): PlannedCombination[] => {
  requireUnique(
    parts.map(({ file }) => file),
    "file",
  )
  requireUnique(
    combinations.map(({ name }) => name),
    "colour name",
  )
  requireUnique(
    sizes.map(({ height }) => height),
    "height",
  )
  const materials = [...new Set(parts.map(({ material }) => material))]
  return combinations.map(({ name, colors }, index) => {
    const chosen = materials.map((material) => ({
      material,
      color: filament(colors[material], material),
    }))
    return {
      id: `c${index}`,
      name,
      materials: Object.fromEntries(
        chosen.map(({ material, color: { hex, roughness } }) => [
          material,
          { hex, roughness },
        ]),
      ),
      hexes: [...new Set(chosen.map(({ color }) => `#${color.hex}`))],
    }
  })
}

export const draftProduct = (
  { title, sizes }: ProductModelRequest,
  combinations: PlannedCombination[],
  salesChannelId: string,
  shippingProfileId: string,
) => ({
  title,
  status: "draft" as const,
  sales_channels: [{ id: salesChannelId }],
  shipping_profile_id: shippingProfileId,
  options: [
    { title: COLOR, values: combinations.map(({ name }) => name) },
    { title: HEIGHT, values: sizes.map(({ height }) => heightLabel(height)) },
  ],
  variants: combinations.flatMap(({ id, name }) =>
    sizes.map(({ height, price }) => ({
      title: `${name} / ${heightLabel(height)}`,
      options: { [COLOR]: name, [HEIGHT]: heightLabel(height) },
      manage_inventory: false,
      height,
      metadata: { combination: id },
      prices: [{ currency_code: "eur", amount: price }],
    })),
  ),
})
