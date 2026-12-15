import { RelatedProducts } from "@components/organisms/related-products"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import type { HttpTypes } from "@medusajs/types"
import { toProductCards } from "@modules/home/lib/home-content"
import { getLocale, getTranslations } from "next-intl/server"

const RELATED_LIMIT = 4

type RelatedProductsContainerProps = {
  product: HttpTypes.StoreProduct
  countryCode: string
}

export async function RelatedProductsContainer({
  product,
  countryCode,
}: RelatedProductsContainerProps) {
  const region = await getRegion(countryCode)

  if (!region) {
    return null
  }

  const queryParams: HttpTypes.StoreProductListParams = {
    region_id: region.id,
    is_giftcard: false,
    fields: "*variants.calculated_price,*categories",
  }
  if (product.collection_id) {
    queryParams.collection_id = [product.collection_id]
  }
  if (product.tags) {
    queryParams.tag_id = product.tags
      .map((tag) => tag.id)
      .filter(Boolean) as string[]
  }

  const [t, locale, { response }] = await Promise.all([
    getTranslations("Product"),
    getLocale(),
    listProducts({ queryParams, countryCode }),
  ])

  const products = response.products
    .filter((related) => related.id !== product.id)
    .slice(0, RELATED_LIMIT)

  if (products.length === 0) {
    return null
  }

  return (
    <RelatedProducts
      titleStart={t("relatedTitleStart")}
      titleAccent={t("relatedTitleAccent")}
      products={toProductCards({ countryCode, locale, products })}
    />
  )
}
