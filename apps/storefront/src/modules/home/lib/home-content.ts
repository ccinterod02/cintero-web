import type { ProductCardProps } from "@components/molecules/product-card"
import { getProductPrice } from "@lib/util/get-product-price"
import type { HttpTypes } from "@medusajs/types"

const tones = ["sand", "teal", "sand", "ink"] as const

export function toCategoryTiles({
  countryCode,
  categories,
  actionLabel,
}: {
  countryCode: string
  categories: {
    name: string
    handle: string
    image?: { src: string; alt: string }
  }[]
  actionLabel: string
}) {
  return categories.map((category, index) => ({
    title: category.name,
    href: `/${countryCode}/categories/${category.handle}`,
    actionLabel,
    image: category.image,
    tone: tones[index % tones.length],
  }))
}

export function toProductCards({
  countryCode,
  locale,
  products,
}: {
  countryCode: string
  locale: string
  products: HttpTypes.StoreProduct[]
}): ProductCardProps[] {
  return products.map((product) => {
    const price = product.variants?.length
      ? getProductPrice({ product }).cheapestPrice
      : null

    return {
      title: product.title,
      href: `/${countryCode}/products/${product.handle}`,
      categoryLabel: product.categories?.[0]?.name,
      image: product.thumbnail
        ? { src: product.thumbnail, alt: product.title }
        : undefined,
      price: price
        ? {
            amount: price.calculated_price_number,
            currencyCode: price.currency_code,
            locale,
          }
        : undefined,
    }
  })
}

export function putMainFirst(
  products: HttpTypes.StoreProduct[],
  mainHandle: unknown,
) {
  return [
    ...products.filter((product) => product.handle === mainHandle),
    ...products.filter((product) => product.handle !== mainHandle),
  ]
}

export function toHero(
  products: HttpTypes.StoreProduct[],
  countryCode: string,
) {
  const product = products.find(({ thumbnail }) => thumbnail)

  return product?.thumbnail
    ? {
        product,
        image: {
          src: product.thumbnail,
          alt: product.title,
          href: `/${countryCode}/products/${product.handle}`,
        },
      }
    : undefined
}

export function toHeroImage(products: HttpTypes.StoreProduct[]) {
  const featured = products.find((product) => product.thumbnail)

  return featured?.thumbnail
    ? { src: featured.thumbnail, alt: featured.title }
    : undefined
}
