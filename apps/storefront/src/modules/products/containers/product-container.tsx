import { ProductDetail } from "@components/organisms/product-detail"
import type { HttpTypes } from "@medusajs/types"
import { ProductDetailsContainer } from "@modules/products/containers/product-details-container"
import { ProductGalleryContainer } from "@modules/products/containers/product-gallery-container"
import { ProductPurchaseContainer } from "@modules/products/containers/product-purchase-container"
import { ProductSelectionProvider } from "@modules/products/containers/product-selection"
import type { ProductModel } from "@modules/products/lib/product-model"
import { getTranslations } from "next-intl/server"
import type { ReactNode } from "react"

type ProductContainerProps = {
  product: HttpTypes.StoreProduct
  countryCode: string
  model?: ProductModel | null
  related?: ReactNode
}

export async function ProductContainer({
  product,
  countryCode,
  model,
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
        gallery={<ProductGalleryContainer product={product} model={model} />}
        related={related}
      >
        <ProductPurchaseContainer product={product} countryCode={countryCode}>
          <ProductDetailsContainer product={product} />
        </ProductPurchaseContainer>
      </ProductDetail>
    </ProductSelectionProvider>
  )
}
