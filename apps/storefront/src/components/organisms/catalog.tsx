import { ButtonLink } from "@components/atoms/button"
import {
  CategoryNav,
  type CategoryNavProps,
} from "@components/molecules/category-nav"
import {
  ProductCard,
  type ProductCardProps,
} from "@components/molecules/product-card"
import { SortMenu, type SortMenuProps } from "@components/molecules/sort-menu"

export type CatalogProps = {
  titleStart: string
  titleAccent?: string
  countLabel: string
  categoryNav: CategoryNavProps
  sort: SortMenuProps
  products: ProductCardProps[]
  nextPage?: { label: string; href: string }
  emptyMessage: string
}

export function Catalog({
  titleStart,
  titleAccent,
  countLabel,
  categoryNav,
  sort,
  products,
  nextPage,
  emptyMessage,
}: CatalogProps) {
  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-16 pt-6 md:px-6 md:pb-20 md:pt-14">
      <header className="flex flex-col gap-2 pb-4 md:pb-8">
        <h1 className="font-display text-[36px] font-semibold leading-10 md:text-[56px] md:leading-[60px]">
          {titleStart}
          {titleAccent && <em className="text-cobalt">{titleAccent}</em>}
        </h1>
        <p className="text-[15px] leading-[22px] text-ink-muted md:text-[17px] md:leading-[26px]">
          {countLabel}
        </p>
      </header>
      <div className="flex flex-col gap-0 md:flex-row md:items-start md:gap-12">
        <CategoryNav {...categoryNav} />
        <div className="flex min-w-0 flex-1 flex-col gap-4 md:gap-6">
          <SortMenu {...sort} />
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
      </div>
    </div>
  )
}
