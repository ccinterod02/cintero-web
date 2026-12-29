import type { NextConfig } from "next"
import { hasRemoteMatch } from "next/dist/shared/lib/match-remote-pattern"
import { createRequire } from "node:module"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

const require = createRequire(import.meta.url)
const configPath = require.resolve("../../next.config.js")

const loadConfig = (): NextConfig => {
  delete require.cache[configPath]
  return require(configPath)
}

describe("next.config", () => {
  let config: NextConfig

  beforeAll(() => {
    vi.stubEnv("NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY", "pk_test")
    vi.stubEnv("NEXT_PUBLIC_MEDUSA_BACKEND_URL", "https://api-3d.example.com")
    config = loadConfig()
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
    expect(await config.rewrites?.()).toHaveProperty("beforeFiles")
    expect(await config.headers?.()).toEqual(
      expect.arrayContaining([expect.objectContaining({ source: "/:path*" })]),
    )
  })

  it("forwards only the tracker, its events and the error reports", async () => {
    expect(await config.rewrites?.()).toMatchObject({
      afterFiles: [
        {
          source: "/script.js",
          destination: "http://cintero3d-umami:3000/script.js",
        },
        {
          source: "/api/send",
          destination: "http://cintero3d-umami:3000/api/send",
        },
        {
          source: "/api/:project(\\d+)/envelope",
          destination: "http://cintero3d-glitchtip:8000/api/:project/envelope/",
        },
      ],
    })
  })

  describe("images", () => {
    const optimizes = (url: string, nextConfig = config) =>
      hasRemoteMatch(
        [],
        (nextConfig.images?.remotePatterns ?? []) as Parameters<
          typeof hasRemoteMatch
        >[1],
        new URL(url),
      )

    it("optimizes images", () => {
      expect(config.images?.unoptimized).not.toBe(true)
    })

    it("optimizes the files the backend serves", () => {
      expect(
        optimizes("https://api-3d.example.com/static/1718-photo.jpg"),
      ).toBe(true)
    })

    it("optimizes the Medusa demo images", () => {
      expect(
        optimizes(
          "https://medusa-public-images.s3.eu-west-1.amazonaws.com/tee-black-front.png",
        ),
      ).toBe(true)
    })

    it("refuses other hosts, paths, protocols and ports", () => {
      expect(optimizes("https://evil.example.com/static/photo.jpg")).toBe(false)
      expect(optimizes("https://api-3d.example.com/admin/photo.jpg")).toBe(
        false,
      )
      expect(optimizes("http://api-3d.example.com/static/photo.jpg")).toBe(
        false,
      )
      expect(
        optimizes("https://api-3d.example.com:8443/static/photo.jpg"),
      ).toBe(false)
    })

    it("refuses buckets other than the Medusa demo one", () => {
      expect(
        optimizes("https://evil.s3.eu-west-1.amazonaws.com/photo.png"),
      ).toBe(false)
      expect(optimizes("https://evil.s3.amazonaws.com/photo.png")).toBe(false)
    })

    it("does not follow redirects away from the allowed sources", () => {
      expect(config.images?.maximumRedirects).toBe(0)
    })

    it("falls back to the local backend when no backend url is set", () => {
      vi.stubEnv("NEXT_PUBLIC_MEDUSA_BACKEND_URL", "")
      const localConfig = loadConfig()
      vi.stubEnv("NEXT_PUBLIC_MEDUSA_BACKEND_URL", "https://api-3d.example.com")

      expect(
        optimizes("http://localhost:9000/static/photo.jpg", localConfig),
      ).toBe(true)
      expect(
        optimizes("http://localhost:3000/static/photo.jpg", localConfig),
      ).toBe(false)
    })

    it("fetches from the backend on the host's private address", () => {
      expect(config.images?.dangerouslyAllowLocalIP).toBe(true)
    })

    it("caps the disk cache at 500 MB", () => {
      expect(config.images?.maximumDiskCacheSize).toBe(500_000_000)
    })
  })
})
