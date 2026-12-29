// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"

const loadMiddleware = async () => {
  vi.resetModules()
  vi.stubEnv("NEXT_PUBLIC_MEDUSA_BACKEND_URL", "http://backend.test")
  vi.stubEnv("NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY", "pk_test")
  vi.stubEnv("NEXT_PUBLIC_DEFAULT_REGION", "es")
  const [{ middleware }, { NextRequest }] = await Promise.all([
    import("./middleware"),
    import("next/server"),
  ])
  return (path: string) =>
    middleware(new NextRequest(`https://3d.cintero.dev${path}`))
}

const sellIn = (...codes: string[]) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({
        regions: [{ id: "reg", countries: codes.map((iso_2) => ({ iso_2 })) }],
      }),
    ),
  )

beforeEach(() => {
  sellIn("es")
})

describe("middleware", () => {
  it.each([
    ["/de", "/es"],
    ["/de/products/dragon?v_id=1", "/es/products/dragon?v_id=1"],
    ["/GB/store", "/es/store"],
  ])("moves %s for good to the shop's country", async (path, target) => {
    const response = await (await loadMiddleware())(path)

    expect(response.status).toBe(308)
    expect(response.headers.get("location")).toBe(
      `https://3d.cintero.dev${target}`,
    )
  })

  it("keeps serving every country the shop sells in", async () => {
    sellIn("es", "de")

    const response = await (await loadMiddleware())("/de/store")

    expect(response.headers.get("location")).toBeNull()
  })

  it("still adds the country to a path without one", async () => {
    const response = await (await loadMiddleware())("/store?page=2")

    expect(response.status).toBe(307)
    expect(response.headers.get("location")).toBe(
      "https://3d.cintero.dev/es/store?page=2",
    )
  })

  it("still serves the default country at the root", async () => {
    const response = await (await loadMiddleware())("/")

    expect(response.headers.get("location")).toBeNull()
  })
})
