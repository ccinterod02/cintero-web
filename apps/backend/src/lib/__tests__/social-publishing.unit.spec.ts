import sharp from "sharp"
import { publishProductToSocial } from "../social-publishing"

const TOKEN = "EAAB-secret-token"

type Call = { method: string; url: string; body: any }

const makeHarness = async (
  options: {
    telegram?: boolean
    claimed?: string[]
    imageCount?: number
    respond?: (call: Call) => any
  } = {},
) => {
  const image = await sharp({
    create: { width: 40, height: 30, channels: 3, background: "#c81e1e" },
  })
    .jpeg()
    .toBuffer()
  const events: string[] = []
  const calls: Call[] = []
  const alerts: string[] = []
  let counter = 0

  const fetchImpl = jest.fn(async (url: string, init?: any) => {
    const call: Call = {
      method: init?.method ?? "GET",
      url,
      body: init?.body ? JSON.parse(init.body) : undefined,
    }
    if (url.startsWith("https://img.test/")) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => "image/jpeg" },
        arrayBuffer: async () =>
          image.buffer.slice(
            image.byteOffset,
            image.byteOffset + image.byteLength,
          ),
      }
    }
    if (url.startsWith("https://api.telegram.org/")) {
      alerts.push(call.body.text)
      return { ok: true, status: 200, json: async () => ({}) }
    }
    const path = new URL(url).pathname.replace(/^\/v[\d.]+/, "")
    call.url = path
    calls.push(call)
    events.push(`graph ${call.method} ${path}`)
    const override = options.respond?.(call)
    if (override) {
      if (override instanceof Error) throw override
      return override
    }
    let body: any = { id: `id-${++counter}` }
    if (path.endsWith("/media_publish")) body = { id: "media-1" }
    if (path.endsWith("/photo_stories"))
      body = { success: true, post_id: "story-1" }
    if (path.endsWith("/feed")) body = { id: "fbpost-1" }
    if (call.method === "GET") body = { status_code: "FINISHED" }
    if (
      path.endsWith("/photos") &&
      call.body &&
      call.body.published !== false
    ) {
      body = { id: "ph-1", post_id: "fbpost-1" }
    }
    return { ok: true, status: 200, json: async () => body }
  })

  const claimedKeys = options.claimed
  const social = {
    claimPublication: jest.fn(async ({ channel, kind }: any) =>
      claimedKeys && !claimedKeys.includes(`${channel}/${kind}`)
        ? null
        : { id: `${channel}-${kind}` },
    ),
    markPublishing: jest.fn(async (id: string, container: string) => {
      events.push(`publishing ${id} ${container}`)
    }),
    markPublished: jest.fn(async (id: string, externalId: string) => {
      events.push(`published ${id} ${externalId}`)
    }),
    markFailed: jest.fn(async (id: string) => {
      events.push(`failed ${id}`)
    }),
    markUncertain: jest.fn(async (id: string) => {
      events.push(`uncertain ${id}`)
    }),
  }
  const fileService = {
    createFiles: jest.fn(async (data: any[]) =>
      data.map((file) => ({
        id: file.filename,
        url: `https://cdn.test/${file.filename}`,
      })),
    ),
  }
  const logger = { warn: jest.fn(), error: jest.fn() }
  const count = options.imageCount ?? 1
  const run = () =>
    publishProductToSocial({
      product: {
        id: "prod_1",
        title: "Dragon",
        description: "A dragon",
        handle: "dragon",
        imageUrls: Array.from(
          { length: count },
          (_, index) => `https://img.test/${index}.jpg`,
        ),
      },
      social,
      fileService,
      fetchImpl: fetchImpl as any,
      logger,
      pageId: "page1",
      instagramUserId: "ig1",
      accessToken: TOKEN,
      storefrontUrl: "https://3d.cintero.dev",
      telegram: options.telegram ? { token: "123:tg", chatId: "9" } : undefined,
      sleep: async () => {},
    })
  return { run, events, calls, alerts, social, fileService, logger, fetchImpl }
}

const index = (events: string[], text: string) =>
  events.findIndex((event) => event.startsWith(text))

describe("publishProductToSocial", () => {
  it("publishes all four with a single image", async () => {
    const h = await makeHarness()
    await h.run()
    expect(h.social.markPublished).toHaveBeenCalledTimes(4)
    const create = h.calls.find(
      (call) => call.url === "/ig1/media" && call.body.media_type === undefined,
    )!
    expect(create.body.image_url).toMatch(/social-prod_1-feed-1\.jpg$/)
    expect(create.body.caption).toContain("Dragon")
    const photoPost = h.calls.find(
      (call) => call.url === "/page1/photos" && call.body.caption,
    )!
    expect(photoPost.body.caption).toContain("/es/products/dragon")
    expect(h.calls.some((call) => call.url === "/page1/photo_stories")).toBe(
      true,
    )
  })

  it("publishes an Instagram carousel and a Facebook multi-photo post with two or more images", async () => {
    const h = await makeHarness({ imageCount: 2 })
    await h.run()
    const media = h.calls.filter((call) => call.url === "/ig1/media")
    expect(media.filter((c) => c.body.is_carousel_item)).toHaveLength(2)
    expect(media.some((c) => c.body.media_type === "CAROUSEL")).toBe(true)
    const feed = h.calls.find((call) => call.url === "/page1/feed")!
    expect(feed.body.attached_media).toHaveLength(2)
    expect(h.social.markPublished).toHaveBeenCalledTimes(4)
  })

  it("renders the Instagram story from the story rendition", async () => {
    const h = await makeHarness({ claimed: ["instagram/story"] })
    await h.run()
    const story = h.calls.find((c) => c.body?.media_type === "STORIES")!
    expect(story.body.image_url).toMatch(/story\.jpg$/)
    expect(h.social.markPublished).toHaveBeenCalledWith(
      "instagram-story",
      "media-1",
    )
  })

  it("uploads an unpublished photo for the Facebook story", async () => {
    const h = await makeHarness({ claimed: ["facebook/story"] })
    await h.run()
    const upload = h.calls.find((c) => c.url === "/page1/photos")!
    expect(upload.body).toEqual({
      url: expect.stringMatching(/story\.jpg$/),
      published: false,
    })
    expect(h.social.markPublishing).toHaveBeenCalledWith(
      "facebook-story",
      "id-1",
    )
    expect(h.social.markPublished).toHaveBeenCalledWith(
      "facebook-story",
      "story-1",
    )
  })

  it("waits for every carousel item before creating the carousel", async () => {
    const h = await makeHarness({ imageCount: 2, claimed: ["instagram/post"] })
    await h.run()
    const creations = h.events.flatMap((event, position) =>
      event === "graph POST /ig1/media" ? [position] : [],
    )
    expect(creations).toHaveLength(3)
    expect(h.events[creations[0] + 1]).toMatch(/^graph GET \//)
    expect(h.events[creations[1] + 1]).toMatch(/^graph GET \//)
  })

  it("records the container before waiting and publishing on Instagram", async () => {
    const h = await makeHarness({ claimed: ["instagram/post"] })
    await h.run()
    const publishing = index(h.events, "publishing instagram-post")
    expect(h.events[publishing]).toBe("publishing instagram-post id-1")
    expect(publishing).toBeLessThan(index(h.events, "graph GET"))
    expect(publishing).toBeLessThan(
      index(h.events, "graph POST /ig1/media_publish"),
    )
  })

  it("records the photo ids before the Facebook multi-photo post and none before a single photo post", async () => {
    const multi = await makeHarness({
      claimed: ["facebook/post"],
      imageCount: 2,
    })
    await multi.run()
    expect(multi.events[index(multi.events, "publishing")]).toBe(
      "publishing facebook-post id-1,id-2",
    )
    expect(index(multi.events, "publishing")).toBeLessThan(
      index(multi.events, "graph POST /page1/feed"),
    )
    const single = await makeHarness({ claimed: ["facebook/post"] })
    await single.run()
    expect(single.social.markPublishing).toHaveBeenCalledWith(
      "facebook-post",
      "",
    )
    expect(index(single.events, "publishing")).toBeLessThan(
      index(single.events, "graph POST /page1/photos"),
    )
  })

  it("skips already claimed triples without image work", async () => {
    const h = await makeHarness({ claimed: [] })
    await h.run()
    expect(h.fetchImpl).not.toHaveBeenCalled()
    expect(h.fileService.createFiles).not.toHaveBeenCalled()
    expect(h.social.markPublishing).not.toHaveBeenCalled()
  })

  it("publishes only the triples it claimed", async () => {
    const h = await makeHarness({ claimed: ["facebook/story"] })
    await h.run()
    expect(h.calls.every((c) => c.url.startsWith("/page1"))).toBe(true)
    expect(h.social.markPublished).toHaveBeenCalledTimes(1)
  })

  it("marks a publish call with an unknown outcome uncertain and others failed", async () => {
    const h = await makeHarness({
      claimed: ["instagram/post", "facebook/story"],
      respond: (call) =>
        call.url === "/ig1/media_publish"
          ? { ok: false, status: 503, json: async () => ({}) }
          : call.url === "/page1/photos"
            ? { ok: false, status: 400, json: async () => ({}) }
            : undefined,
    })
    await h.run()
    expect(h.social.markUncertain).toHaveBeenCalledWith(
      "instagram-post",
      expect.any(String),
    )
    expect(h.social.markFailed).toHaveBeenCalledWith(
      "facebook-story",
      expect.any(String),
    )
  })

  it("keeps publishing the others after one fails", async () => {
    const h = await makeHarness({
      respond: (call) =>
        call.body?.media_type === "STORIES"
          ? { ok: false, status: 400, json: async () => ({}) }
          : undefined,
    })
    await h.run()
    expect(h.social.markFailed).toHaveBeenCalledWith(
      "instagram-story",
      expect.any(String),
    )
    expect(h.social.markPublished).toHaveBeenCalledTimes(3)
  })

  it("marks every claimed row failed and alerts when rendering fails", async () => {
    const h = await makeHarness({ telegram: true })
    h.fileService.createFiles.mockRejectedValue(new Error("disk full"))
    await h.run()
    expect(h.social.markFailed).toHaveBeenCalledTimes(4)
    expect(h.alerts).toHaveLength(4)
    expect(h.calls).toHaveLength(0)
  })

  it("sends one alert naming product, channel, kind and status", async () => {
    const h = await makeHarness({
      telegram: true,
      claimed: ["facebook/story"],
      respond: (call) =>
        call.url === "/page1/photos"
          ? { ok: false, status: 400, json: async () => ({}) }
          : undefined,
    })
    await h.run()
    expect(h.alerts).toHaveLength(1)
    expect(h.alerts[0]).toContain("Dragon")
    expect(h.alerts[0]).toContain("facebook")
    expect(h.alerts[0]).toContain("story")
    expect(h.alerts[0]).toContain("failed")
  })

  it("sends no alert without Telegram settings", async () => {
    const h = await makeHarness({
      claimed: ["facebook/story"],
      respond: (call) =>
        call.url === "/page1/photos"
          ? { ok: false, status: 400, json: async () => ({}) }
          : undefined,
    })
    await h.run()
    expect(h.alerts).toHaveLength(0)
    expect(h.social.markFailed).toHaveBeenCalledTimes(1)
  })

  it("never puts the access token in logs or alerts", async () => {
    const h = await makeHarness({
      telegram: true,
      respond: () => ({
        ok: false,
        status: 400,
        json: async () => ({ error: { message: `bad ${TOKEN}` } }),
      }),
    })
    await h.run()
    const text = JSON.stringify([
      h.logger.error.mock.calls,
      h.logger.warn.mock.calls,
      h.alerts,
      h.social.markFailed.mock.calls,
    ])
    expect(h.alerts.length).toBeGreaterThan(0)
    expect(text).not.toContain(TOKEN)
  })
})
