import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getRegion } from "@lib/data/regions"
import { getSiteOrigin } from "@lib/util/site"
import { CatalogContainer } from "@modules/store/containers/catalog-container"
import { parsePage, parseSortBy } from "@modules/store/lib/catalog"
import { getTranslations } from "next-intl/server"

type Props = {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ sortBy?: string; page?: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const [{ countryCode }, searchParams, origin, t] = await Promise.all([
    props.params,
    props.searchParams,
    getSiteOrigin(),
    getTranslations("Catalog"),
  ])
  const page = parsePage(searchParams.page)
  const catalogUrl = `${origin}/${countryCode}/store`

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: {
      canonical: page > 1 ? `${catalogUrl}?page=${page}` : catalogUrl,
    },
  }
}

export default async function StorePage(props: Props) {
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
