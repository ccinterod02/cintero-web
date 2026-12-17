import sharp from "sharp"
import { publishProductToSocial } from "../social-publishing"

const INSTAGRAM_TOKEN = "IGAA-secret-token"
const FACEBOOK_TOKEN = "EAAB-secret-token"

type Call = {
  method: string
  url: string
  host: string
  authorization?: string
  body: any
}

const makeHarness = async (
  options: {
    telegram?: boolean
    instagram?: boolean
    facebook?: boolean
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
      host: new URL(url).host,
      authorization: init?.headers?.authorization,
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
    if (path === "/me/assigned_instagram_accounts") {
      return {
        ok: true,
        status: 200,
        json: async () => ({ data: [{ id: "ig1", username: "cintero3d" }] }),
      }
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
    markSkipped: jest.fn(async (id: string) => {
      events.push(`skipped ${id}`)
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
      instagram:
        options.instagram === false
          ? undefined
          : { accessToken: INSTAGRAM_TOKEN },
      facebook:
        options.facebook === false
          ? undefined
          : { pageId: "page1", accessToken: FACEBOOK_TOKEN },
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
    expect(publishing).toBeLessThan(index(h.events, "graph GET /id-1"))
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
      respond: (call) => ({
        ok: false,
        status: 400,
        json: async () => ({
          error: { message: `bad ${call.authorization}` },
        }),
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
    expect(text).not.toContain(INSTAGRAM_TOKEN)
    expect(text).not.toContain(FACEBOOK_TOKEN)
  })

  it("calls Instagram with the Instagram token and Facebook with the Page token, both on graph.facebook.com", async () => {
    const h = await makeHarness()
    await h.run()
    const instagramCalls = h.calls.filter((call) =>
      call.url.startsWith("/ig1/"),
    )
    const facebookCalls = h.calls.filter((call) =>
      call.url.startsWith("/page1/"),
    )
    expect(instagramCalls.length).toBeGreaterThan(0)
    expect(facebookCalls.length).toBeGreaterThan(0)
    for (const call of instagramCalls) {
      expect(call.host).toBe("graph.facebook.com")
      expect(call.authorization).toBe(`Bearer ${INSTAGRAM_TOKEN}`)
    }
    for (const call of facebookCalls) {
      expect(call.host).toBe("graph.facebook.com")
      expect(call.authorization).toBe(`Bearer ${FACEBOOK_TOKEN}`)
    }
  })

  it("records Facebook rows as skipped and posts only to Instagram when Facebook is not configured", async () => {
    const h = await makeHarness({ facebook: false })
    await h.run()
    expect(h.social.claimPublication).toHaveBeenCalledTimes(4)
    expect(h.social.markSkipped.mock.calls).toEqual([
      ["facebook-post", "facebook is not configured"],
      ["facebook-story", "facebook is not configured"],
    ])
    expect(h.social.markPublished.mock.calls.map(([id]) => id)).toEqual([
      "instagram-post",
      "instagram-story",
    ])
    expect(h.calls.some((call) => call.url.startsWith("/page1/"))).toBe(false)
    expect(h.social.markFailed).not.toHaveBeenCalled()
  })

  it("records Instagram rows as skipped and posts only to Facebook when Instagram is not configured", async () => {
    const h = await makeHarness({ instagram: false })
    await h.run()
    expect(h.social.markSkipped.mock.calls).toEqual([
      ["instagram-post", "instagram is not configured"],
      ["instagram-story", "instagram is not configured"],
    ])
    expect(h.social.markPublished.mock.calls.map(([id]) => id)).toEqual([
      "facebook-post",
      "facebook-story",
    ])
    expect(h.calls.some((call) => call.url.startsWith("/ig1/"))).toBe(false)
  })

  it("keeps publishing the enabled channel when a skipped row cannot be recorded", async () => {
    const h = await makeHarness({ facebook: false })
    h.social.markSkipped.mockRejectedValue(new Error("database down"))
    await h.run()
    expect(h.social.markPublished.mock.calls.map(([id]) => id)).toEqual([
      "instagram-post",
      "instagram-story",
    ])
    expect(h.logger.error).toHaveBeenCalledTimes(2)
    expect(h.logger.error.mock.calls[0][0]).toContain("database down")
  })

  it("asks Meta for the Instagram account id once per run", async () => {
    const h = await makeHarness({ imageCount: 2 })
    await h.run()
    const me = h.calls.filter(
      (call) => call.url === "/me/assigned_instagram_accounts",
    )
    expect(me).toHaveLength(1)
    expect(me[0].host).toBe("graph.facebook.com")
    expect(me[0].authorization).toBe(`Bearer ${INSTAGRAM_TOKEN}`)
    expect(h.social.markPublished).toHaveBeenCalledTimes(4)
  })

  it("does not ask for the Instagram account id when no Instagram row was claimed", async () => {
    const h = await makeHarness({
      claimed: ["facebook/post", "facebook/story"],
    })
    await h.run()
    expect(
      h.calls.some((call) => call.url === "/me/assigned_instagram_accounts"),
    ).toBe(false)
  })

  it("fails the Instagram rows and still posts to Facebook when the account id cannot be read", async () => {
    const h = await makeHarness({
      telegram: true,
      respond: (call) =>
        call.url === "/me/assigned_instagram_accounts"
          ? {
              ok: false,
              status: 400,
              json: async () => ({
                error: { message: "Invalid OAuth access token", code: 190 },
              }),
            }
          : undefined,
    })
    await h.run()
    expect(h.social.markFailed.mock.calls.map(([id]) => id)).toEqual([
      "instagram-post",
      "instagram-story",
    ])
    expect(h.social.markUncertain).not.toHaveBeenCalled()
    expect(h.social.markPublished.mock.calls.map(([id]) => id)).toEqual([
      "facebook-post",
      "facebook-story",
    ])
    expect(
      h.calls.filter((call) => call.url === "/me/assigned_instagram_accounts"),
    ).toHaveLength(1)
    expect(h.alerts).toHaveLength(2)
    expect(h.alerts[0]).toContain("Invalid OAuth access token")
  })

  it("does no image work when every claimed row belongs to a disabled channel", async () => {
    const h = await makeHarness({
      facebook: false,
      claimed: ["facebook/post", "facebook/story"],
    })
    await h.run()
    expect(h.social.markSkipped).toHaveBeenCalledTimes(2)
    expect(h.fileService.createFiles).not.toHaveBeenCalled()
    expect(h.calls).toEqual([])
  })
})
