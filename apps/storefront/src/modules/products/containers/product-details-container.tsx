"use client"

import { DetailList } from "@components/molecules/detail-list"
import type { HttpTypes } from "@medusajs/types"
import { findVariant, toDetailRows } from "@modules/products/lib/product-view"
import { useTranslations } from "next-intl"
import { useProductSelection } from "./product-selection"

type ProductDetailsContainerProps = {
  product: HttpTypes.StoreProduct
}

export function ProductDetailsContainer({
  product,
}: ProductDetailsContainerProps) {
  const t = useTranslations("Product")
  const [selection] = useProductSelection(product)

  return (
    <DetailList
      title={t("details")}
      rows={toDetailRows(
        product,
        {
          material: t("detailMaterial"),
          dimensions: t("detailDimensions"),
          weight: t("detailWeight"),
          dimensionsValue: (size) => t("dimensionsValue", size),
          weightValue: (value) => t("weightValue", { value }),
        },
        findVariant(product, selection),
      )}
    />
  )
}
