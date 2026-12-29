"use client"

import { ProductGallery } from "@components/molecules/product-gallery"
import type { HttpTypes } from "@medusajs/types"
import {
  findVariant,
  toGalleryImages,
} from "@modules/products/lib/product-view"
import type { ProductModel } from "@modules/products/lib/product-model"
import { useTranslations } from "next-intl"
import { useState } from "react"
import { ModelViewerContainer } from "./model-viewer-container"
import { useProductSelection } from "./product-selection"

type ProductGalleryContainerProps = {
  product: HttpTypes.StoreProduct
  model?: ProductModel | null
}

export function ProductGalleryContainer({
  product,
  model,
}: ProductGalleryContainerProps) {
  const t = useTranslations("Product")
  const [selection] = useProductSelection(product)
  const [viewing, setViewing] = useState(false)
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
      images={images}
      viewer={
        model
          ? {
              open: viewing,
              openLabel: t("viewer.open"),
              closeLabel: t("viewer.close"),
              onToggle: setViewing,
              content: (
                <ModelViewerContainer
                  product={product}
                  model={model}
                  variant={variant}
                />
              ),
            }
          : undefined
      }
    />
  )
}
