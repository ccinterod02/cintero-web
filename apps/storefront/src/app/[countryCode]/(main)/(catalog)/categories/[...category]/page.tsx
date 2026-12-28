import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getCategoryByHandle } from "@lib/data/categories"
import { CatalogContainer } from "@modules/store/containers/catalog-container"
import { parsePage, parseSortBy } from "@modules/store/lib/catalog"
import { getSiteOrigin } from "@lib/util/site"
import { getTranslations } from "next-intl/server"

type Props = {
  params: Promise<{ category: string[]; countryCode: string }>
  searchParams: Promise<{ sortBy?: string; page?: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const t = await getTranslations("Catalog")
  try {
    const [productCategory, origin] = await Promise.all([
      getCategoryByHandle(params.category),
      getSiteOrigin(),
    ])

    const title = t("categoryMetaTitle", { name: productCategory.name })

    return {
      title,
      description:
        productCategory.description ||
        t("categoryMetaDescription", { name: productCategory.name }),
      alternates: {
        canonical: `${origin}/${params.countryCode}/categories/${params.category.join("/")}`,
      },
    }
  } catch {
    notFound()
  }
}

export default async function CategoryPage(props: Props) {
  const [params, { sortBy, page }] = await Promise.all([
    props.params,
    props.searchParams,
  ])

  const productCategory = await getCategoryByHandle(params.category)

  if (!productCategory) {
    notFound()
  }

  return (
    <CatalogContainer
      countryCode={params.countryCode}
      sortBy={parseSortBy(sortBy)}
      page={parsePage(page)}
      category={productCategory}
    />
  )
}
