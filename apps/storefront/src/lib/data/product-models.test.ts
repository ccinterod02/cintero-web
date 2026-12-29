import { beforeEach, describe, expect, it, vi } from "vitest"
import { getProductModel } from "./product-models"

const fetch = vi.hoisted(() => vi.fn())

vi.mock("@lib/config", () => ({ sdk: { client: { fetch } } }))
vi.mock("./cookies", () => ({ getCacheOptions: async () => ({}) }))

describe("getProductModel", () => {
  beforeEach(() => {
    fetch.mockReset()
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
    fetch.mockRejectedValue(new Error("Not Found"))

    expect(await getProductModel("prod_1")).toBeNull()
  })
})
