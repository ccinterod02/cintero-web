import { beforeEach, describe, expect, it, vi } from "vitest"

const { start, capture } = vi.hoisted(() => ({
  start: vi.fn(),
  capture: vi.fn(),
}))

vi.mock("./browser-client", () => ({ start, capture }))

const load = async () => {
  vi.resetModules()
  return import("./reporting")
}

describe("reporting", () => {
  beforeEach(() => {
    start.mockReset()
    capture.mockReset()
  })

  it("sends an error that happened before the client was ready", async () => {
    const { reportError, startReporting } = await load()
    const error = new Error("boom")

    reportError(error)
    startReporting({ publicKey: "abc", projectId: "3" })

    await vi.waitFor(() => expect(capture).toHaveBeenCalledWith(error))
    expect(start).toHaveBeenCalledWith(
      `http://abc@${window.location.host}/3`,
      "/api/3/envelope?sentry_version=7&sentry_key=abc",
    )
  })

  it("starts the client once", async () => {
    const { startReporting } = await load()

    startReporting({ publicKey: "abc", projectId: "3" })
    startReporting({ publicKey: "abc", projectId: "3" })

    await vi.waitFor(() => expect(start).toHaveBeenCalled())
    expect(start).toHaveBeenCalledTimes(1)
  })
})
