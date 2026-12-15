import { describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
vi.mock("next/headers", () => ({ headers: vi.fn() }))

import { STORE_NAME } from "./site"

describe("STORE_NAME", () => {
  it("is the cintero3d brand", () => {
    expect(STORE_NAME).toBe("cintero3d")
  })
})
