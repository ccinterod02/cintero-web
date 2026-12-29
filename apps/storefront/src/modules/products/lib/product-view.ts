import type { OptionGroupData } from "@components/organisms/product-purchase"
import type { GalleryImage } from "@components/molecules/product-gallery"
import type { DetailRow } from "@components/molecules/detail-list"
import { getProductPrice } from "@lib/util/get-product-price"
import { isVariantInStock } from "@lib/util/inventory"
import type { HttpTypes } from "@medusajs/types"

export type Selection = Record<string, string | undefined>

const hexPattern = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i

const optionsAsKeymap = (variant: HttpTypes.StoreProductVariant) =>
  (variant.options ?? []).reduce<Record<string, string>>((keymap, option) => {
    if (option.option_id) {
      keymap[option.option_id] = option.value
    }
    return keymap
  }, {})

export function defaultSelection(product: HttpTypes.StoreProduct): Selection {
  const variant =
    product.variants?.find(isVariantInStock) ?? product.variants?.[0]

  return variant ? optionsAsKeymap(variant) : {}
}

export function findVariant(
  product: HttpTypes.StoreProduct,
  selection: Selection,
) {
  const selectedEntries = Object.entries(selection)

  return product.variants?.find((variant) => {
    const keymap = optionsAsKeymap(variant)
    const keys = Object.keys(keymap)

    return (
      keys.length === selectedEntries.length &&
      selectedEntries.every(([optionId, value]) => keymap[optionId] === value)
    )
  })
}

const isHex = (value: unknown): value is string =>
  typeof value === "string" && hexPattern.test(value)

const hexOf = (value: HttpTypes.StoreProductOptionValue) => {
  const hex = value.metadata?.hex
  return isHex(hex) ? hex : undefined
}

const hexesOf = (value: HttpTypes.StoreProductOptionValue) => {
  const hexes = value.metadata?.hexes
  return Array.isArray(hexes) && hexes.length > 1 && hexes.every(isHex)
    ? { hexes }
    : {}
}

export function toOptionGroups(
  product: HttpTypes.StoreProduct,
  selection: Selection,
): OptionGroupData[] {
  return (product.options ?? []).flatMap((option): OptionGroupData[] => {
    const seen = new Set<string>()
    const values = (option.values ?? []).filter((value) => {
      if (seen.has(value.value)) {
        return false
      }
      seen.add(value.value)
      return true
    })

    if (values.length < 2) {
      return []
    }

    const base = {
      id: option.id,
      label: option.title,
      value: selection[option.id] ?? "",
    }

    if (values.every((value) => hexOf(value))) {
      return [
        {
          ...base,
          kind: "color" as const,
          options: values.map((value) => ({
            id: value.value,
            name: value.value,
            hex: hexOf(value) as string,
            ...hexesOf(value),
          })),
        },
      ]
    }

    return [
      {
        ...base,
        kind: "chip" as const,
        options: values.map((value) => ({
          id: value.value,
          name: value.value,
        })),
      },
    ]
  })
}

export function selectPrice(
  product: HttpTypes.StoreProduct,
  variantId: string | undefined,
) {
  const { cheapestPrice, variantPrice } = getProductPrice({
    product,
    variantId,
  })
  const price = variantPrice ?? cheapestPrice

  return price
    ? {
        amount: price.calculated_price_number,
        currencyCode: price.currency_code,
      }
    : undefined
}

export function getPurchaseState(
  variant: HttpTypes.StoreProductVariant | undefined,
): { canBuy: true } | { canBuy: false; reason: "unavailable" | "outOfStock" } {
  if (!variant) {
    return { canBuy: false, reason: "unavailable" }
  }

  return isVariantInStock(variant)
    ? { canBuy: true }
    : { canBuy: false, reason: "outOfStock" }
}

const imageIds = (variant?: HttpTypes.StoreProductVariant) =>
  new Set((variant?.images ?? []).map((image) => image.id))

const imagesForVariant = (
  product: HttpTypes.StoreProduct,
  variantId: string | undefined,
) => {
  const images = product.images ?? []
  if (variantId === undefined) {
    return images
  }

  const variants = product.variants ?? []
  const own = imageIds(variants.find((variant) => variant.id === variantId))
  const assigned = new Set(
    variants.flatMap((variant) => [...imageIds(variant)]),
  )
  const chosen = [
    ...images.filter((image) => own.has(image.id)),
    ...images.filter((image) => !assigned.has(image.id)),
  ]

  return chosen.length ? chosen : images
}

export function toGalleryImages(
  product: HttpTypes.StoreProduct,
  {
    title,
    thumbnailLabel,
  }: { title: string; thumbnailLabel: (number: number) => string },
  variantId?: string,
): GalleryImage[] {
  return imagesForVariant(product, variantId).map((image, index) => ({
    id: image.id,
    src: image.url,
    alt: title,
    thumbnailLabel: thumbnailLabel(index + 1),
  }))
}

export function toDetailRows(
  product: HttpTypes.StoreProduct,
  labels: {
    material: string
    dimensions: string
    weight: string
    dimensionsValue: (size: {
      length: number
      width: number
      height: number
    }) => string
    weightValue: (value: number) => string
  },
  variant?: HttpTypes.StoreProductVariant,
): DetailRow[] {
  const rows: DetailRow[] = []
  const measured = variant?.length && variant.width && variant.height
  const { length, width, height } = measured ? variant : product

  if (product.material) {
    rows.push({ label: labels.material, value: product.material })
  }
  if (length && width && height) {
    rows.push({
      label: labels.dimensions,
      value: labels.dimensionsValue({ length, width, height }),
    })
  }
  if (product.weight) {
    rows.push({
      label: labels.weight,
      value: labels.weightValue(product.weight),
    })
  }

  return rows
}
