import { Catalog } from "@components/organisms/catalog"
import { listProductsWithSort } from "@lib/data/products"
import { toProductCards } from "@modules/home/lib/home-content"
import {
  buildNextPage,
  buildSortOptions,
  type CatalogSort,
} from "@modules/store/lib/catalog"
import { getLocale, getTranslations } from "next-intl/server"

const PAGE_SIZE = 12

type CatalogContainerProps = {
  countryCode: string
  sortBy: CatalogSort
  page: number
  category?: { id: string; name: string; handle: string }
}

export async function CatalogContainer({
  countryCode,
  sortBy,
  page,
  category,
}: CatalogContainerProps) {
  const [t, locale, { response }] = await Promise.all([
    getTranslations("Catalog"),
    getLocale(),
    listProductsWithSort({
      page,
      sortBy,
      countryCode,
      queryParams: {
        limit: PAGE_SIZE,
        fields: "*variants.calculated_price,*categories",
        ...(category ? { category_id: [category.id] } : {}),
        ...(sortBy === "created_at" ? { order: "-created_at" } : {}),
      },
    }),
  ])

  const basePath = category
    ? `/${countryCode}/categories/${category.handle}`
    : `/${countryCode}/store`
  const sortLabels = {
    created_at: t("sort.created_at"),
    price_asc: t("sort.price_asc"),
    price_desc: t("sort.price_desc"),
  }

  return (
    <Catalog
      countLabel={t("pieceCount", { count: response.count })}
      sort={{
        label: t("sortLabel", { option: sortLabels[sortBy] }),
        navigationLabel: t("sortNavigation"),
        options: buildSortOptions({ basePath, sortBy, labels: sortLabels }),
      }}
      products={toProductCards({
        countryCode,
        locale,
        products: response.products,
      })}
      nextPage={buildNextPage({
        basePath,
        sortBy,
        page,
        count: response.count,
        pageSize: PAGE_SIZE,
        label: t("loadMore"),
      })}
      emptyMessage={t("empty")}
    />
  )
}
