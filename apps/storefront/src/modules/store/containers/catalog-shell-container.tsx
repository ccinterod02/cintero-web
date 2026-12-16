import { CatalogShell } from "@components/organisms/catalog-shell"
import { listCategories } from "@lib/data/categories"
import { getTranslations } from "next-intl/server"
import type { ReactNode } from "react"

export async function CatalogShellContainer({
  countryCode,
  children,
}: {
  countryCode: string
  children: ReactNode
}) {
  const [t, categories] = await Promise.all([
    getTranslations("Catalog"),
    listCategories({ parent_category_id: "null" }),
  ])

  return (
    <CatalogShell
      storeHref={`/${countryCode}/store`}
      allLabel={t("all")}
      allTitle={{ start: t("titleStart"), accent: t("titleAccent") }}
      navigationLabel={t("categoriesLabel")}
      categories={categories.map((category) => ({
        name: category.name,
        handle: category.handle,
        href: `/${countryCode}/categories/${category.handle}`,
      }))}
    >
      {children}
    </CatalogShell>
  )
}
