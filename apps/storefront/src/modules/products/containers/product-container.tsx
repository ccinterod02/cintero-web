import { DetailList } from "@components/molecules/detail-list"
import { ProductDetail } from "@components/organisms/product-detail"
import type { HttpTypes } from "@medusajs/types"
import { ProductGalleryContainer } from "@modules/products/containers/product-gallery-container"
import { ProductPurchaseContainer } from "@modules/products/containers/product-purchase-container"
import { ProductSelectionProvider } from "@modules/products/containers/product-selection"
import { toDetailRows } from "@modules/products/lib/product-view"
import { getTranslations } from "next-intl/server"
import type { ReactNode } from "react"

type ProductContainerProps = {
  product: HttpTypes.StoreProduct
  countryCode: string
  related?: ReactNode
}

export async function ProductContainer({
  product,
  countryCode,
  related,
}: ProductContainerProps) {
  const t = await getTranslations("Product")
  const category = product.categories?.[0]

  return (
    <ProductSelectionProvider product={product}>
      <ProductDetail
        breadcrumb={{
          label: t("breadcrumb"),
          items: category
            ? [
                {
                  label: category.name,
                  href: `/${countryCode}/categories/${category.handle}`,
                },
              ]
            : [],
          current: product.title,
        }}
        gallery={<ProductGalleryContainer product={product} />}
        related={related}
      >
        <ProductPurchaseContainer product={product} countryCode={countryCode}>
          <DetailList
            title={t("details")}
            rows={toDetailRows(product, {
              material: t("detailMaterial"),
              dimensions: t("detailDimensions"),
              weight: t("detailWeight"),
              dimensionsValue: (size) => t("dimensionsValue", size),
              weightValue: (value) => t("weightValue", { value }),
            })}
          />
        </ProductPurchaseContainer>
      </ProductDetail>
    </ProductSelectionProvider>
  )
}
