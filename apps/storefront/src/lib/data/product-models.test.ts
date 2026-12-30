import { FetchError } from "@medusajs/js-sdk"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { getProductModel } from "./product-models"

const { fetch, reportServerError } = vi.hoisted(() => ({
  fetch: vi.fn(),
  reportServerError: vi.fn(),
}))

vi.mock("@lib/config", () => ({ sdk: { client: { fetch } } }))
vi.mock("@modules/errors/lib/report-server-error", () => ({
  reportServerError,
}))
vi.mock("./cookies", () => ({ getCacheOptions: async () => ({}) }))

describe("getProductModel", () => {
  beforeEach(() => {
    fetch.mockReset()
    reportServerError.mockReset()
  })

  it("reads the model of a product", async () => {
    const model = { version: "v1", size: {}, finishes: {} }
    fetch.mockResolvedValue({ model })

    expect(await getProductModel("prod_1")).toBe(model)
    expect(fetch).toHaveBeenCalledWith(
      "/store/product-models/prod_1",
      expect.anything(),
    )
  })

  it("leaves the product page alone when there is no model", async () => {
    fetch.mockRejectedValue(new FetchError("Not Found", "Not Found", 404))

    expect(await getProductModel("prod_1")).toBeNull()
    expect(reportServerError).not.toHaveBeenCalled()
  })

  it.each([
    new FetchError("Broken", "Internal Server Error", 500),
    new TypeError("fetch failed"),
  ])("reports a failure and leaves the page alone: %s", async (error) => {
    fetch.mockRejectedValue(error)

    expect(await getProductModel("prod_1")).toBeNull()
    expect(reportServerError).toHaveBeenCalledWith(error, "Product model")
  })
})
