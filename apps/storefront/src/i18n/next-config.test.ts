import type { NextConfig } from "next"
import { createRequire } from "node:module"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

const require = createRequire(import.meta.url)

describe("next.config", () => {
  let config: NextConfig

  beforeAll(() => {
    vi.stubEnv("NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY", "pk_test")
    config = require("../../next.config.js")
  })

  afterAll(() => {
    vi.unstubAllEnvs()
  })

  it("points next-intl at the request config", () => {
    expect(config.turbopack?.resolveAlias?.["next-intl/config"]).toBe(
      "./src/i18n/request.ts",
    )
  })

  it("emits a standalone server for the container image", () => {
    expect(config.output).toBe("standalone")
  })

  it("keeps the starter options", async () => {
    expect(config.reactStrictMode).toBe(true)
    expect(config.images?.unoptimized).toBe(true)
    expect(await config.rewrites?.()).toHaveProperty("beforeFiles")
    expect(await config.headers?.()).toEqual(
      expect.arrayContaining([expect.objectContaining({ source: "/:path*" })]),
    )
  })
})
