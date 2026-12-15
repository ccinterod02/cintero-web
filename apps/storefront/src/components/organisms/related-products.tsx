import {
  ProductCard,
  type ProductCardProps,
} from "@components/molecules/product-card"

type RelatedProductsProps = {
  titleStart: string
  titleAccent: string
  products: ProductCardProps[]
}

export function RelatedProducts({
  titleStart,
  titleAccent,
  products,
}: RelatedProductsProps) {
  if (products.length === 0) {
    return null
  }

  return (
    <section className="flex flex-col gap-6 border-t border-ink md:gap-7">
      <h2 className="pt-10 font-display text-[28px] font-semibold leading-8 md:pt-14 md:text-display-l">
        {titleStart}
        <em className="text-cobalt">{titleAccent}</em>
      </h2>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-7 md:grid-cols-[repeat(auto-fill,minmax(220px,1fr))] md:gap-6">
        {products.map((product) => (
          <li key={product.href}>
            <ProductCard {...product} />
          </li>
        ))}
      </ul>
    </section>
  )
}
