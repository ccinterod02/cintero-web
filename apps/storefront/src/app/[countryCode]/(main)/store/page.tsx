import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getRegion } from "@lib/data/regions"
import { CatalogContainer } from "@modules/store/containers/catalog-container"
import { parsePage, parseSortBy } from "@modules/store/lib/catalog"
import { getTranslations } from "next-intl/server"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Catalog")

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
  }
}

export default async function StorePage(props: {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ sortBy?: string; page?: string }>
}) {
  const [{ countryCode }, { sortBy, page }] = await Promise.all([
    props.params,
    props.searchParams,
  ])
  const region = await getRegion(countryCode)

  if (!region) {
    notFound()
  }

  return (
    <CatalogContainer
      countryCode={countryCode}
      sortBy={parseSortBy(sortBy)}
      page={parsePage(page)}
    />
  )
}
