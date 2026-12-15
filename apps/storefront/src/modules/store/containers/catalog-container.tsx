import { Catalog } from "@components/organisms/catalog"
import { listCategories } from "@lib/data/categories"
import { listProductsWithSort } from "@lib/data/products"
import { toProductCards } from "@modules/home/lib/home-content"
import {
  buildCategoryNavItems,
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
  const [t, locale, categories, { response }] = await Promise.all([
    getTranslations("Catalog"),
    getLocale(),
    listCategories({ parent_category_id: "null" }),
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
      titleStart={category ? category.name : t("titleStart")}
      titleAccent={category ? undefined : t("titleAccent")}
      countLabel={t("pieceCount", { count: response.count })}
      categoryNav={{
        label: t("categoriesLabel"),
        items: buildCategoryNavItems({
          countryCode,
          categories,
          allLabel: t("all"),
          currentHandle: category?.handle,
        }),
      }}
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
