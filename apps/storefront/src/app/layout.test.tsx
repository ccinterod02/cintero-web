import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"
import RootLayout from "./layout"

const { getLocale } = vi.hoisted(() => ({ getLocale: vi.fn() }))

vi.mock("next-intl/server", () => ({ getLocale }))

vi.mock("next-intl", () => ({
  NextIntlClientProvider: ({ children }: { children: React.ReactNode }) => (
    <div data-intl-provider="">{children}</div>
  ),
}))

vi.mock("next/font/google", () => ({
  Fraunces: () => ({ variable: "display-font" }),
  Instrument_Sans: () => ({ variable: "sans-font" }),
}))

vi.mock("@lib/util/env", () => ({
  getBaseURL: () => "https://3d.cintero.dev",
}))

async function renderLayout() {
  return renderToStaticMarkup(
    await RootLayout({ children: <p>Contenido</p> })
  )
}

describe("RootLayout", () => {
  beforeEach(() => {
    getLocale.mockResolvedValue("es")
  })

  it("renders the page with the brand fonts and colors", async () => {
    const html = await renderLayout()

    expect(html).toContain('lang="es"')
    expect(html).toContain('class="display-font sans-font"')
    expect(html).toContain(
      '<body class="bg-surface font-sans text-ink antialiased">'
    )
  })

  it("takes the page language from the configured locale", async () => {
    getLocale.mockResolvedValue("en")

    expect(await renderLayout()).toContain('lang="en"')
  })

  it("gives the page access to the translations", async () => {
    expect(await renderLayout()).toContain(
      '<div data-intl-provider=""><main class="relative"><p>Contenido</p></main></div>'
    )
  })
})
