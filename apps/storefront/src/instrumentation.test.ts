// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { start, capture } = vi.hoisted(() => ({
  start: vi.fn(),
  capture: vi.fn(),
}))

vi.mock("@modules/errors/lib/server-client", () => ({ start, capture }))

import { onRequestError, register } from "./instrumentation"

const request = { path: "/es/cart", method: "GET", headers: {} }
const context = { routePath: "/[countryCode]/cart" } as never

describe("instrumentation", () => {
  beforeEach(() => {
    start.mockReset()
    capture.mockReset()
    vi.stubEnv("NEXT_RUNTIME", "nodejs")
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("reports server errors with their route", async () => {
    vi.stubEnv("GLITCHTIP_DSN", "http://abc@glitchtip:8000/3")
    const error = new Error("boom")

    await register()
    await onRequestError(error, request, context)

    expect(start).toHaveBeenCalledWith("http://abc@glitchtip:8000/3")
    expect(capture).toHaveBeenCalledWith(error, "GET /[countryCode]/cart")
  })

  it("does nothing without a project", async () => {
    vi.stubEnv("GLITCHTIP_DSN", "")

    await register()
    await onRequestError(new Error("boom"), request, context)

    expect(start).not.toHaveBeenCalled()
    expect(capture).not.toHaveBeenCalled()
  })
})
