const createNextIntlPlugin = require("next-intl/plugin")
const checkEnvVariables = require("./check-env-variables")

checkEnvVariables()

/**
 * Medusa Cloud-related environment variables
 */
const S3_HOSTNAME = process.env.MEDUSA_CLOUD_S3_HOSTNAME
const S3_PATHNAME = process.env.MEDUSA_CLOUD_S3_PATHNAME

const BACKEND_URL = new URL(
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || "http://localhost:9000",
)

const UMAMI_URL = process.env.UMAMI_URL || "http://cintero3d-umami:3000"
const GLITCHTIP_URL =
  process.env.GLITCHTIP_URL || "http://cintero3d-glitchtip:8000"

/**
 * @type {import('next').NextConfig}
 */
const nextConfig = {
  output: "standalone",
  reactStrictMode: true,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "Link", value: '</.well-known/ucp>; rel="ucp"' }],
      },
      {
        source: "/:countryCode/products/:handle",
        headers: [{ key: "Vary", value: "Accept" }],
      },
    ]
  },
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/:countryCode/products/:handle([^/.]+).md",
          destination: "/:countryCode/products/:handle/markdown",
        },
        {
          source: "/:countryCode/products/:handle([^/.]+)",
          has: [{ type: "header", key: "accept", value: ".*text/markdown.*" }],
          destination: "/:countryCode/products/:handle/markdown",
        },
      ],
      afterFiles: [
        ...["/script.js", "/api/send"].map((source) => ({
          source,
          destination: `${UMAMI_URL}${source}`,
        })),
        {
          source: "/api/:project(\\d+)/envelope",
          destination: `${GLITCHTIP_URL}/api/:project/envelope/`,
        },
      ],
    }
  },
  logging: {
    fetches: {
      fullUrl: true,
    },
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    dangerouslyAllowLocalIP: true,
    maximumRedirects: 0,
    maximumDiskCacheSize: 500_000_000,
    remotePatterns: [
      {
        protocol: BACKEND_URL.protocol.replace(":", ""),
        hostname: BACKEND_URL.hostname,
        port: BACKEND_URL.port,
        pathname: "/static/**",
      },
      {
        protocol: "https",
        hostname: "medusa-public-images.s3.eu-west-1.amazonaws.com",
      },
      ...(S3_HOSTNAME && S3_PATHNAME
        ? [
            {
              protocol: "https",
              hostname: S3_HOSTNAME,
              pathname: S3_PATHNAME,
            },
          ]
        : []),
    ],
  },
}

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts")

module.exports = withNextIntl(nextConfig)
