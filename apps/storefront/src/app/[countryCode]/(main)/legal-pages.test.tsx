import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import messages from "../../../../messages/es.json"

vi.mock("server-only", () => ({}))
vi.mock("next/headers", () => ({ headers: vi.fn() }))
vi.mock("next-intl/server", () => ({
  getTranslations: async (namespace: string) => {
    const section = (
      messages as unknown as Record<string, Record<string, string>>
    )[namespace]
    const t = (key: string) => section[key]
    t.rich = t
    return t
  },
}))

import ContactPage, {
  generateMetadata as contactMetadata,
} from "./contact/page"
import PrivacyPage, {
  generateMetadata as privacyMetadata,
} from "./privacy/page"

const render = async (page: () => Promise<React.ReactElement>) =>
  renderToStaticMarkup(await page())

describe("privacy page", () => {
  it("shows the contact email as the controller contact", async () => {
    const html = await render(PrivacyPage)

    expect(html).toContain("cintero3d@gmail.com")
    expect(html).toContain("cintero3d")
  })

  it("is written for the shop and not for the Medusa template", async () => {
    const html = await render(PrivacyPage)

    expect(html).not.toMatch(/Medusa/i)
    expect(html).not.toContain("placeholder")
  })

  it("covers the data collected, rights, complaint authority and cookies", async () => {
    const html = await render(PrivacyPage)

    expect(html).toContain("aepd.es")
    expect(html).toMatch(/cookies técnicas/)
    expect(html).toMatch(/portabilidad/)
    expect(html).toMatch(/teléfono/)
  })

  it("explains the cookieless analytics and its legal basis", async () => {
    const html = await render(PrivacyPage)

    expect(html).toContain("Umami")
    expect(html).toMatch(/interés legítimo/)
    expect(html).toMatch(/dirección IP/)
  })

  it("has a Spanish title", async () => {
    const metadata = await privacyMetadata()

    expect(metadata.title).toBe("Política de privacidad")
  })
})

describe("contact page", () => {
  it("shows the contact email as a mailto link", async () => {
    const html = await render(ContactPage)

    expect(html).toContain('href="mailto:cintero3d@gmail.com"')
  })

  it("does not mention Medusa", async () => {
    const html = await render(ContactPage)

    expect(html).not.toMatch(/Medusa/i)
    expect(html).not.toContain("placeholder")
  })

  it("has a Spanish title", async () => {
    const metadata = await contactMetadata()

    expect(metadata.title).toBe("Contacto")
  })
})
