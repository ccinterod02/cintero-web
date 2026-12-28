import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { getRegion, listRegions } = vi.hoisted(() => ({
  getRegion: vi.fn(),
  listRegions: vi.fn(),
}))

vi.mock("server-only", () => ({}))
vi.mock("next/headers", () => ({ headers: vi.fn() }))
vi.mock("@lib/data/regions", () => ({ getRegion, listRegions }))
vi.mock("@modules/home/containers/home-container", () => ({
  HomeContainer: () => <p>home</p>,
}))

vi.mock("next-intl/server", () => ({
  getLocale: async () => "es",
  getTranslations: async () => (key: string) => key,
}))

import Home, { generateMetadata } from "./page"

const jsonLd = async () => {
  const html = renderToStaticMarkup(
    await Home({ params: Promise.resolve({ countryCode: "es" }) }),
  )
  const match = html.match(
    /<script type="application\/ld\+json">(.*?)<\/script>/,
  )
  return JSON.parse(match![1].replace(/\\u003c/g, "<")) as Record<
    string,
    unknown
  >[]
}

describe("home page", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_BASE_URL = "https://3d.cintero.dev"
    const region = {
      currency_code: "eur",
      countries: [{ iso_2: "es" }],
      metadata: {
        return_window_days: 30,
        shipping_rate: 0,
        handling_days_min: 1,
        handling_days_max: 2,
        transit_days_min: 2,
        transit_days_max: 4,
      },
    }
    getRegion.mockResolvedValue(region)
    listRegions.mockResolvedValue([region])
  })

  it("describes the organization and the website", async () => {
    const [organization, website] = await jsonLd()

    expect(organization).toMatchObject({
      "@type": "Organization",
      name: "cintero3d",
      url: "https://3d.cintero.dev",
    })
    expect(website).toMatchObject({
      "@type": "WebSite",
      name: "cintero3d",
      url: "https://3d.cintero.dev/es",
    })
  })

  it("declares its language as Spanish", async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ countryCode: "es" }),
    })

    expect(metadata.alternates?.languages).toEqual({
      "es-ES": "https://3d.cintero.dev/es",
      "x-default": "https://3d.cintero.dev",
    })
  })

  it("does not advertise a return policy or a search action", async () => {
    const data = await jsonLd()

    expect(JSON.stringify(data)).not.toMatch(
      /hasMerchantReturnPolicy|SearchAction|search_term_string/,
    )
  })
})
