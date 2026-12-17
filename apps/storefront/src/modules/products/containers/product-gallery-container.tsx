"use client"

import { ProductGallery } from "@components/molecules/product-gallery"
import type { HttpTypes } from "@medusajs/types"
import {
  findVariant,
  toGalleryImages,
} from "@modules/products/lib/product-view"
import { useTranslations } from "next-intl"
import { useProductSelection } from "./product-selection"

type ProductGalleryContainerProps = {
  product: HttpTypes.StoreProduct
}

export function ProductGalleryContainer({
  product,
}: ProductGalleryContainerProps) {
  const t = useTranslations("Product")
  const [selection] = useProductSelection(product)
  const variant = findVariant(product, selection)
  const images = toGalleryImages(
    product,
    {
      title: product.title,
      thumbnailLabel: (number) => t("galleryThumbnail", { number }),
    },
    variant?.id,
  )

  return (
    <ProductGallery
      key={images.map((image) => image.id).join(",")}
      images={images}
    />
  )
}
