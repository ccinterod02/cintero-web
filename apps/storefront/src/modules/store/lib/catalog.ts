import type { CategoryNavItem } from "@components/molecules/category-nav"
import type { SortMenuOption } from "@components/molecules/sort-menu"

export type CatalogSort = "price_asc" | "price_desc" | "created_at"

const sortValues: CatalogSort[] = ["created_at", "price_asc", "price_desc"]

export function parseSortBy(value: string | undefined): CatalogSort {
  return sortValues.find((sort) => sort === value) ?? "created_at"
}

export function parsePage(value: string | undefined) {
  const page = Number.parseInt(value ?? "", 10)
  return Number.isInteger(page) && page >= 1 ? page : 1
}

export function buildCategoryNavItems({
  countryCode,
  categories,
  allLabel,
  currentHandle,
}: {
  countryCode: string
  categories: { name: string; handle: string }[]
  allLabel: string
  currentHandle?: string
}): CategoryNavItem[] {
  return [
    {
      label: allLabel,
      href: `/${countryCode}/store`,
      current: currentHandle === undefined,
    },
    ...categories.map((category) => ({
      label: category.name,
      href: `/${countryCode}/categories/${category.handle}`,
      current: category.handle === currentHandle,
    })),
  ]
}

export function buildSortOptions({
  basePath,
  sortBy,
  labels,
}: {
  basePath: string
  sortBy: CatalogSort
  labels: Record<CatalogSort, string>
}): SortMenuOption[] {
  return sortValues.map((sort) => ({
    label: labels[sort],
    href: `${basePath}?sortBy=${sort}`,
    ...(sort === sortBy ? { current: true } : {}),
  }))
}

export function buildNextPage({
  basePath,
  sortBy,
  page,
  count,
  pageSize,
  label,
}: {
  basePath: string
  sortBy: CatalogSort
  page: number
  count: number
  pageSize: number
  label: string
}) {
  if (page * pageSize >= count) {
    return undefined
  }

  return { label, href: `${basePath}?sortBy=${sortBy}&page=${page + 1}` }
}
