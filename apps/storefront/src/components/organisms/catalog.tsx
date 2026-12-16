import { ButtonLink } from "@components/atoms/button"
import {
  ProductCard,
  type ProductCardProps,
} from "@components/molecules/product-card"
import { SortMenu, type SortMenuProps } from "@components/molecules/sort-menu"

export type CatalogProps = {
  countLabel: string
  sort: SortMenuProps
  products: ProductCardProps[]
  nextPage?: { label: string; href: string }
  emptyMessage: string
}

export function Catalog({
  countLabel,
  sort,
  products,
  nextPage,
  emptyMessage,
}: CatalogProps) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4 md:gap-6">
      <div className="flex items-center justify-between gap-4">
        <p className="text-[15px] leading-[22px] text-ink-muted md:text-[17px] md:leading-[26px]">
          {countLabel}
        </p>
        <SortMenu {...sort} />
      </div>
      {products.length > 0 ? (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-7 md:grid-cols-3 md:gap-x-6 md:gap-y-10 large:grid-cols-4">
          {products.map((product) => (
            <li key={product.href}>
              <ProductCard {...product} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-10 text-body-l text-ink-muted">{emptyMessage}</p>
      )}
      {nextPage && (
        <div className="flex justify-center pt-4">
          <ButtonLink href={nextPage.href} variant="secondary">
            {nextPage.label}
          </ButtonLink>
        </div>
      )}
    </div>
  )
}
