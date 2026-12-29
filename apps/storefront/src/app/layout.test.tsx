import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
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

vi.mock("@modules/errors/containers/error-reporter", () => ({
  ErrorReporter: ({ projectId }: { projectId: string }) => (
    <div data-error-project={projectId} />
  ),
}))

vi.mock("@lib/util/env", () => ({
  getBaseURL: () => "https://3d.cintero.dev",
}))

async function renderLayout() {
  return renderToStaticMarkup(await RootLayout({ children: <p>Contenido</p> }))
}

describe("RootLayout", () => {
  beforeEach(() => {
    getLocale.mockResolvedValue("es")
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("renders the page with the brand fonts and colors", async () => {
    const html = await renderLayout()

    expect(html).toContain('lang="es"')
    expect(html).toContain('class="display-font sans-font"')
    expect(html).toContain(
      '<body class="bg-surface font-sans text-ink antialiased">',
    )
  })

  it("takes the page language from the configured locale", async () => {
    getLocale.mockResolvedValue("en")

    expect(await renderLayout()).toContain('lang="en"')
  })

  it("gives the page access to the translations", async () => {
    expect(await renderLayout()).toContain(
      '<div data-intl-provider=""><main class="relative"><p>Contenido</p></main></div>',
    )
  })

  it("reports errors from outside the page only with a project", async () => {
    vi.stubEnv("GLITCHTIP_DSN", "")
    expect(await renderLayout()).not.toContain("data-error-project")

    vi.stubEnv("GLITCHTIP_DSN", "http://abc@glitchtip:8000/3")
    expect(await renderLayout()).toContain(
      '</main></div><div data-error-project="3"></div>',
    )
  })
})
