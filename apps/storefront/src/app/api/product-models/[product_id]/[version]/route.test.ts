import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { GET } from "./route"

const VERSION = "0b9f7a52-55c1-4c4b-8a53-1f6a55f0a001"

const visit = (product_id: string, version = VERSION) =>
  GET(new Request("http://localhost:8000"), {
    params: Promise.resolve({ product_id, version }),
  })

describe("product model file", () => {
  const backend = vi.fn()

  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_MEDUSA_BACKEND_URL", "http://backend:9000")
    vi.stubEnv("NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY", "pk_test")
    vi.stubGlobal("fetch", backend)
    backend.mockReset()
    backend.mockImplementation(
      async () =>
        new Response("glTF", {
          headers: { etag: `"${VERSION}"`, "content-length": "4" },
        }),
    )
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it("serves the file of the backend from the shop's own address", async () => {
    const response = await visit("prod_01ABC")

    expect(response.status).toBe(200)
    expect(await response.text()).toBe("glTF")
    expect(response.headers.get("content-type")).toBe("model/gltf-binary")
    expect(response.headers.get("cache-control")).toBe("public, max-age=86400")
    const [url, init] = backend.mock.calls[0]
    expect(String(url)).toBe(
      "http://backend:9000/store/product-models/prod_01ABC/file",
    )
    expect(init.headers).toEqual({ "x-publishable-api-key": "pk_test" })
  })

  it("does not keep a newer file under an older address", async () => {
    const response = await visit("prod_01ABC", "older")

    expect(response.status).toBe(404)
    expect(response.headers.get("cache-control")).toBe("no-store")
  })

  it("answers 404 when the shop has no such model", async () => {
    backend.mockResolvedValue(new Response("", { status: 404 }))

    expect((await visit("prod_01ABC")).status).toBe(404)
  })

  it("answers 502 when the backend is down", async () => {
    backend.mockRejectedValue(new Error("refused"))

    expect((await visit("prod_01ABC")).status).toBe(502)
  })

  it("never asks the backend for anything that is not a product", async () => {
    expect((await visit("../../admin")).status).toBe(404)
    expect((await visit("prod_1/../../x")).status).toBe(404)
    expect(backend).not.toHaveBeenCalled()
  })
})
