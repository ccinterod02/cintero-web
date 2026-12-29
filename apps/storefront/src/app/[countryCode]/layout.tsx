import { getRegion } from "@lib/data/regions"
import { AnalyticsScript } from "@modules/analytics/containers/analytics-script"
import { notFound } from "next/navigation"

export default async function CountryCodeLayout(props: {
  children: React.ReactNode
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params

  // The middleware lets paths with a "." through without checking the country code
  if (!(await getRegion(countryCode.toLowerCase()))) {
    notFound()
  }

  const websiteId = process.env.UMAMI_WEBSITE_ID

  return (
    <>
      {props.children}
      {websiteId && <AnalyticsScript websiteId={websiteId} />}
    </>
  )
}
