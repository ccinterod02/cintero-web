import { describe, expect, it, vi } from "vitest"
import { getCollectionByHandle } from "./collections"

const fetch = vi.hoisted(() => vi.fn())

vi.mock("@lib/config", () => ({ sdk: { client: { fetch } } }))
vi.mock("./cookies", () => ({ getCacheOptions: async () => ({}) }))

describe("getCollectionByHandle", () => {
  it("asks for the collection with its metadata", async () => {
    fetch.mockResolvedValue({ collections: [{ id: "col_1" }] })

    expect(await getCollectionByHandle("portada")).toEqual({ id: "col_1" })
    expect(fetch).toHaveBeenCalledWith(
      "/store/collections",
      expect.objectContaining({
        query: { handle: "portada", fields: "id,metadata", limit: 1 },
      }),
    )
  })

  it("returns nothing when the shop has no such collection", async () => {
    fetch.mockResolvedValue({ collections: [] })

    expect(await getCollectionByHandle("portada")).toBeUndefined()
  })
})
