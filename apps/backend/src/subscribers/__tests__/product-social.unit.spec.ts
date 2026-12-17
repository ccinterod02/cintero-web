import { createHash } from "node:crypto"
import productSocial, { config } from "../product-social"
import { publishProductToSocial } from "../../lib/social-publishing"

jest.mock("../../lib/social-publishing", () => ({
  publishProductToSocial: jest.fn(),
}))

const published = {
  id: "prod_1",
  status: "published",
  title: "Dragon",
  description: "A dragon",
  handle: "dragon",
  images: [
    { url: "https://f.test/b.jpg", rank: 1 },
    { url: "https://f.test/a.jpg", rank: 0 },
  ],
}

const buildContainer = (
  product: any,
  hasBaseline = true,
  storedToken: Record<string, unknown> | null = null,
) => {
  const logger = { warn: jest.fn(), error: jest.fn() }
  const query = {
    graph: jest.fn().mockResolvedValue({ data: product ? [product] : [] }),
  }
  const social = {
    hasBaseline: jest.fn().mockResolvedValue(hasBaseline),
    getAccessToken: jest.fn().mockResolvedValue(storedToken),
  }
  const fileService = {}
  const container = {
    resolve: (key: string) =>
      key === "logger"
        ? logger
        : key === "query"
          ? query
          : key === "social"
            ? social
            : fileService,
  }
  return { container: container as any, logger, query, social }
}

const run = (container: any) =>
  productSocial({ event: { data: { id: "prod_1" } }, container } as any)

describe("product social subscriber", () => {
  const env = process.env
  const mocked = publishProductToSocial as jest.Mock

  beforeEach(() => {
    mocked.mockReset()
    process.env = {
      ...env,
      INSTAGRAM_ACCESS_TOKEN: "IGAA-seed",
      META_PAGE_ID: "page1",
      META_PAGE_ACCESS_TOKEN: "EAAB-page",
      STOREFRONT_URL: "https://3d.cintero.dev",
    }
    delete process.env.TELEGRAM_BOT_TOKEN
    delete process.env.TELEGRAM_CHAT_ID
  })

  afterEach(() => {
    process.env = env
  })

  it("listens to product.created and product.updated", () => {
    expect(config.event).toEqual(["product.created", "product.updated"])
  })

  it.each([
    [["STOREFRONT_URL"]],
    [["INSTAGRAM_ACCESS_TOKEN", "META_PAGE_ID"]],
    [["INSTAGRAM_ACCESS_TOKEN", "META_PAGE_ACCESS_TOKEN"]],
  ])("warns once and does nothing without %j", async (names) => {
    for (const name of names) delete process.env[name]
    const { container, logger, query } = buildContainer(published)
    await run(container)
    expect(logger.warn).toHaveBeenCalledTimes(1)
    expect(query.graph).not.toHaveBeenCalled()
    expect(mocked).not.toHaveBeenCalled()
  })

  it.each(["INSTAGRAM_ACCESS_TOKEN"])(
    "publishes to Facebook only without %s",
    async (name) => {
      delete process.env[name]
      const { container, logger, social } = buildContainer(published)
      await run(container)
      expect(logger.warn).not.toHaveBeenCalled()
      expect(social.getAccessToken).not.toHaveBeenCalled()
      const input = mocked.mock.calls[0][0]
      expect(input.instagram).toBeUndefined()
      expect(input.facebook).toEqual({
        pageId: "page1",
        accessToken: "EAAB-page",
      })
    },
  )

  it.each(["META_PAGE_ID", "META_PAGE_ACCESS_TOKEN"])(
    "publishes to Instagram only without %s",
    async (name) => {
      delete process.env[name]
      const { container, logger } = buildContainer(published)
      await run(container)
      expect(logger.warn).not.toHaveBeenCalled()
      const input = mocked.mock.calls[0][0]
      expect(input.facebook).toBeUndefined()
      expect(input.instagram).toEqual({ accessToken: "IGAA-seed" })
    },
  )

  it("ignores a leftover INSTAGRAM_USER_ID", async () => {
    process.env.INSTAGRAM_USER_ID = "stale"
    const { container } = buildContainer(published)
    await run(container)
    expect(mocked.mock.calls[0][0].instagram).toEqual({
      accessToken: "IGAA-seed",
    })
  })

  it("uses the stored Instagram token refreshed from the same env token", async () => {
    const { container } = buildContainer(published, true, {
      channel: "instagram",
      access_token: "IGAA-refreshed",
      seed_digest: createHash("sha256").update("IGAA-seed").digest("hex"),
      obtained_at: new Date(),
      expires_at: null,
    })
    await run(container)
    expect(mocked.mock.calls[0][0].instagram).toEqual({
      accessToken: "IGAA-refreshed",
    })
  })

  it("ignores products that are not published", async () => {
    const { container, social } = buildContainer({
      ...published,
      status: "draft",
    })
    await run(container)
    expect(social.hasBaseline).not.toHaveBeenCalled()
    expect(mocked).not.toHaveBeenCalled()
  })

  it("warns once and does nothing for a published product without images", async () => {
    const { container, logger } = buildContainer({ ...published, images: [] })
    await run(container)
    expect(logger.warn).toHaveBeenCalledTimes(1)
    expect(mocked).not.toHaveBeenCalled()
  })

  it("warns once and does nothing without a baseline", async () => {
    const { container, logger } = buildContainer(published, false)
    await run(container)
    expect(logger.warn).toHaveBeenCalledTimes(1)
    expect(mocked).not.toHaveBeenCalled()
  })

  it("publishes a published product with images in rank order", async () => {
    const { container } = buildContainer(published)
    await run(container)
    expect(mocked).toHaveBeenCalledTimes(1)
    const input = mocked.mock.calls[0][0]
    expect(input.product).toEqual({
      id: "prod_1",
      title: "Dragon",
      description: "A dragon",
      handle: "dragon",
      imageUrls: ["https://f.test/a.jpg", "https://f.test/b.jpg"],
    })
    expect(input.telegram).toBeUndefined()
  })

  it("passes Telegram settings when configured", async () => {
    process.env.TELEGRAM_BOT_TOKEN = "123:abc"
    process.env.TELEGRAM_CHAT_ID = "9"
    const { container } = buildContainer(published)
    await run(container)
    expect(mocked.mock.calls[0][0].telegram).toEqual({
      token: "123:abc",
      chatId: "9",
    })
  })

  it("logs an error and does not throw when publishing fails", async () => {
    mocked.mockRejectedValue(new Error("boom"))
    const { container, logger } = buildContainer(published)
    await expect(run(container)).resolves.toBeUndefined()
    expect(logger.error).toHaveBeenCalledTimes(1)
  })
})
