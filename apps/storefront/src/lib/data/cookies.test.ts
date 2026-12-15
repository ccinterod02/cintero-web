// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"

const cookieStore = { get: vi.fn() }

vi.mock("server-only", () => ({}))
vi.mock("next/headers", () => ({ cookies: vi.fn(async () => cookieStore) }))

import { getCacheOptions } from "./cookies"

describe("getCacheOptions", () => {
  beforeEach(() => {
    cookieStore.get.mockReset()
  })

  it("expires cached data after a minute for visitors without a cache id", async () => {
    cookieStore.get.mockReturnValue(undefined)

    await expect(getCacheOptions("products")).resolves.toEqual({
      revalidate: 60,
    })
  })

  it("tags cached data with the visitor cache id and expires it after a minute", async () => {
    cookieStore.get.mockReturnValue({ value: "abc" })

    await expect(getCacheOptions("products")).resolves.toEqual({
      tags: ["products-abc"],
      revalidate: 60,
    })
  })
})
