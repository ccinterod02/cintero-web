import {
  GRAPH_API_VERSION,
  MetaGraphError,
  facebookPublishMultiPhotoPost,
  facebookPublishPhotoPost,
  facebookPublishPhotoStory,
  facebookUploadPhoto,
  instagramCreateCarouselContainer,
  instagramCreateCarouselItem,
  instagramCreateImageContainer,
  instagramCreateStoryContainer,
  instagramGetUserId,
  instagramPublishContainer,
  instagramRefreshAccessToken,
  instagramWaitForContainer,
} from "../meta-graph"

const TOKEN = "EAAB-secret-token"
const instagramBase = `https://graph.instagram.com/${GRAPH_API_VERSION}`
const facebookBase = `https://graph.facebook.com/${GRAPH_API_VERSION}`

type Reply = { status?: number; body?: unknown } | Error

const setup = (replies: Reply[]) => {
  const calls: {
    url: string
    method: string
    headers: Record<string, string>
    body?: any
  }[] = []
  const queue = [...replies]
  const fetchImpl = jest.fn(async (url: string, init: any) => {
    calls.push({
      url,
      method: init.method,
      headers: init.headers,
      body: init.body === undefined ? undefined : JSON.parse(init.body),
    })
    const reply = queue.shift()
    if (!reply) throw new Error("no reply queued")
    if (reply instanceof Error) throw reply
    const status = reply.status ?? 200
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => reply.body ?? {},
    }
  })
  const sleep = jest.fn(async () => undefined)
  const config = {
    fetchImpl,
    accessToken: TOKEN,
    sleep,
    maxPollAttempts: 3,
    pollIntervalMs: 10,
  }
  return { calls, config, sleep }
}

const failure = async (promise: Promise<unknown>) => {
  try {
    await promise
  } catch (error) {
    return error as MetaGraphError
  }
  throw new Error("expected rejection")
}

describe("meta graph client", () => {
  it("pins the graph version", () => {
    expect(GRAPH_API_VERSION).toBe("v27.0")
  })

  describe("instagram", () => {
    it("creates a single image container", async () => {
      const { calls, config } = setup([{ body: { id: "c1" } }])
      const id = await instagramCreateImageContainer(config, "ig1", {
        imageUrl: "https://x/a.jpg",
        caption: "hi",
      })
      expect(id).toBe("c1")
      expect(calls).toHaveLength(1)
      expect(calls[0].method).toBe("POST")
      expect(calls[0].url).toBe(`${instagramBase}/ig1/media`)
      expect(calls[0].body).toEqual({
        image_url: "https://x/a.jpg",
        caption: "hi",
      })
      expect(calls[0].headers.authorization).toBe(`Bearer ${TOKEN}`)
      expect(calls[0].url).not.toContain(TOKEN)
    })

    it("builds a carousel from child containers", async () => {
      const { calls, config } = setup([
        { body: { id: "k1" } },
        { body: { id: "k2" } },
        { body: { id: "car" } },
      ])
      const first = await instagramCreateCarouselItem(
        config,
        "ig1",
        "https://x/1.jpg",
      )
      const second = await instagramCreateCarouselItem(
        config,
        "ig1",
        "https://x/2.jpg",
      )
      const carousel = await instagramCreateCarouselContainer(config, "ig1", {
        childIds: [first, second],
        caption: "cap",
      })
      expect(carousel).toBe("car")
      expect(calls.map((c) => c.body)).toEqual([
        { image_url: "https://x/1.jpg", is_carousel_item: true },
        { image_url: "https://x/2.jpg", is_carousel_item: true },
        { media_type: "CAROUSEL", children: "k1,k2", caption: "cap" },
      ])
      expect(calls.every((c) => c.url === `${instagramBase}/ig1/media`)).toBe(
        true,
      )
    })

    it("creates a story container", async () => {
      const { calls, config } = setup([{ body: { id: "s1" } }])
      const id = await instagramCreateStoryContainer(
        config,
        "ig1",
        "https://x/s.jpg",
      )
      expect(id).toBe("s1")
      expect(calls[0].body).toEqual({
        image_url: "https://x/s.jpg",
        media_type: "STORIES",
      })
    })

    it("polls until the container is finished", async () => {
      const { calls, config, sleep } = setup([
        { body: { status_code: "IN_PROGRESS" } },
        { body: { status_code: "FINISHED" } },
      ])
      await instagramWaitForContainer(config, "c1")
      expect(calls.map((c) => [c.method, c.url])).toEqual([
        ["GET", `${instagramBase}/c1?fields=status_code`],
        ["GET", `${instagramBase}/c1?fields=status_code`],
      ])
      expect(sleep).toHaveBeenCalledTimes(1)
      expect(sleep).toHaveBeenCalledWith(10)
    })

    it.each(["ERROR", "EXPIRED"])("fails definitely on %s", async (code) => {
      const { config } = setup([{ body: { status_code: code } }])
      const error = await failure(instagramWaitForContainer(config, "c1"))
      expect(error).toBeInstanceOf(MetaGraphError)
      expect(error.uncertain).toBe(false)
      expect(error.message).toContain(code)
    })

    it("gives up after the attempt cap", async () => {
      const { calls, config, sleep } = setup([
        { body: { status_code: "IN_PROGRESS" } },
        { body: { status_code: "IN_PROGRESS" } },
        { body: { status_code: "IN_PROGRESS" } },
      ])
      const error = await failure(instagramWaitForContainer(config, "c1"))
      expect(error.uncertain).toBe(false)
      expect(calls).toHaveLength(3)
      expect(sleep).toHaveBeenCalledTimes(2)
    })

    it("publishes a container and returns the media id", async () => {
      const { calls, config } = setup([{ body: { id: "m1" } }])
      const id = await instagramPublishContainer(config, "ig1", "c1")
      expect(id).toBe("m1")
      expect(calls[0].url).toBe(`${instagramBase}/ig1/media_publish`)
      expect(calls[0].body).toEqual({ creation_id: "c1" })
    })
  })

  describe("facebook", () => {
    it("publishes a single photo post", async () => {
      const { calls, config } = setup([
        { body: { id: "p1", post_id: "pg_p1" } },
      ])
      const id = await facebookPublishPhotoPost(config, "pg", {
        url: "https://x/a.jpg",
        message: "hello",
      })
      expect(id).toBe("pg_p1")
      expect(calls[0].url).toBe(`${facebookBase}/pg/photos`)
      expect(calls[0].body).toEqual({
        url: "https://x/a.jpg",
        caption: "hello",
      })
    })

    it("uploads unpublished photos then posts them to the feed", async () => {
      const { calls, config } = setup([
        { body: { id: "u1" } },
        { body: { id: "u2" } },
        { body: { id: "post1" } },
      ])
      const first = await facebookUploadPhoto(config, "pg", "https://x/1.jpg")
      const second = await facebookUploadPhoto(config, "pg", "https://x/2.jpg")
      const post = await facebookPublishMultiPhotoPost(config, "pg", {
        photoIds: [first, second],
        message: "hello",
      })
      expect(post).toBe("post1")
      expect(calls.map((c) => [c.url, c.body])).toEqual([
        [
          `${facebookBase}/pg/photos`,
          { url: "https://x/1.jpg", published: false },
        ],
        [
          `${facebookBase}/pg/photos`,
          { url: "https://x/2.jpg", published: false },
        ],
        [
          `${facebookBase}/pg/feed`,
          {
            message: "hello",
            attached_media: [{ media_fbid: "u1" }, { media_fbid: "u2" }],
          },
        ],
      ])
    })

    it("publishes a photo story from an uploaded photo", async () => {
      const { calls, config } = setup([
        { body: { id: "u1" } },
        { body: { success: true, post_id: "st1" } },
      ])
      const photo = await facebookUploadPhoto(config, "pg", "https://x/s.jpg")
      const story = await facebookPublishPhotoStory(config, "pg", photo)
      expect(story).toBe("st1")
      expect(calls[1].url).toBe(`${facebookBase}/pg/photo_stories`)
      expect(calls[1].body).toEqual({ photo_id: "u1" })
    })
  })

  describe("instagram account id", () => {
    it("reads the account id from the wrapped /me reply", async () => {
      const { calls, config } = setup([
        {
          body: {
            data: [{ user_id: "17841400000000001", username: "cintero3d" }],
          },
        },
      ])
      expect(await instagramGetUserId(config)).toBe("17841400000000001")
      expect(calls).toHaveLength(1)
      expect(calls[0].method).toBe("GET")
      expect(calls[0].url).toBe(`${instagramBase}/me?fields=user_id`)
      expect(calls[0].headers.authorization).toBe(`Bearer ${TOKEN}`)
    })

    it("reads the account id from a flat /me reply", async () => {
      const { config } = setup([{ body: { user_id: "17841400000000001" } }])
      expect(await instagramGetUserId(config)).toBe("17841400000000001")
    })

    it("rejects a /me reply without a text user_id", async () => {
      for (const body of [
        {},
        { data: [] },
        { data: [{ user_id: 17841400000000001 }] },
        { user_id: "" },
      ]) {
        const { config } = setup([{ body }])
        const error = await failure(instagramGetUserId(config))
        expect(error).toBeInstanceOf(MetaGraphError)
        expect(error.uncertain).toBe(false)
      }
    })
  })

  describe("instagram token refresh", () => {
    const refreshUrl = `https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${TOKEN}`

    it("refreshes a long-lived token through the query string only", async () => {
      const { calls, config } = setup([
        {
          body: {
            access_token: "IGAA-new-token",
            token_type: "bearer",
            expires_in: 5183944,
          },
        },
      ])
      const result = await instagramRefreshAccessToken(config)
      expect(result).toEqual({
        accessToken: "IGAA-new-token",
        expiresInSeconds: 5183944,
      })
      expect(calls).toHaveLength(1)
      expect(calls[0].method).toBe("GET")
      expect(calls[0].url).toBe(refreshUrl)
      expect(calls[0].headers.authorization).toBeUndefined()
      expect(calls[0].body).toBeUndefined()
    })

    it("rejects a reply without a token or expiry", async () => {
      for (const body of [
        { expires_in: 5183944 },
        { access_token: "IGAA-new-token" },
        { access_token: "IGAA-new-token", expires_in: 0 },
      ]) {
        const { config } = setup([{ body }])
        const error = await failure(instagramRefreshAccessToken(config))
        expect(error).toBeInstanceOf(MetaGraphError)
        expect(error.uncertain).toBe(false)
        expect(error.message).not.toContain(TOKEN)
      }
    })

    it("reports a refused refresh with the graph error and no token", async () => {
      const { config } = setup([
        {
          status: 400,
          body: {
            error: {
              message: `Session has expired ${TOKEN}`,
              code: 190,
              type: "OAuthException",
            },
          },
        },
      ])
      const error = await failure(instagramRefreshAccessToken(config))
      expect(error.message).toContain("400")
      expect(error.message).toContain("190")
      expect(error.message).toContain("Session has expired")
      expect(error.message).not.toContain(TOKEN)
    })

    it("reports a network error without the token", async () => {
      const { config } = setup([new Error(`boom ${TOKEN}`)])
      const error = await failure(instagramRefreshAccessToken(config))
      expect(error.message).toContain("network error or timeout")
      expect(error.message).not.toContain(TOKEN)
    })
  })

  describe("failure classification", () => {
    it("treats a network error on a publish call as uncertain", async () => {
      const { config } = setup([new Error(`socket hang up ${TOKEN}`)])
      const error = await failure(
        instagramPublishContainer(config, "ig1", "c1"),
      )
      expect(error).toBeInstanceOf(MetaGraphError)
      expect(error.uncertain).toBe(true)
      expect(error.message).not.toContain(TOKEN)
    })

    it("treats a network error on a non-publish call as definite", async () => {
      const { config } = setup([new Error("boom")])
      const error = await failure(
        instagramCreateImageContainer(config, "ig1", {
          imageUrl: "u",
          caption: "c",
        }),
      )
      expect(error.uncertain).toBe(false)
    })

    it("treats a 500 on a publish call as uncertain", async () => {
      const { config } = setup([
        { status: 500, body: { error: { message: "oops" } } },
      ])
      const error = await failure(
        instagramPublishContainer(config, "ig1", "c1"),
      )
      expect(error.uncertain).toBe(true)
    })

    it.each([
      [
        "feed",
        (c: any) =>
          facebookPublishMultiPhotoPost(c, "pg", {
            photoIds: ["a"],
            message: "m",
          }),
      ],
      [
        "photos",
        (c: any) =>
          facebookPublishPhotoPost(c, "pg", { url: "u", message: "m" }),
      ],
      ["photo_stories", (c: any) => facebookPublishPhotoStory(c, "pg", "a")],
    ])("treats a 502 on %s as uncertain", async (_name, run) => {
      const { config } = setup([{ status: 502 }])
      const error = await failure(run(config))
      expect(error.uncertain).toBe(true)
    })

    it("treats a 500 on an unpublished upload as definite", async () => {
      const { config } = setup([{ status: 500 }])
      const error = await failure(facebookUploadPhoto(config, "pg", "u"))
      expect(error.uncertain).toBe(false)
    })

    it("treats a 400 on a publish call as definite", async () => {
      const { config } = setup([
        {
          status: 400,
          body: {
            error: { message: "bad", code: 100, type: "OAuthException" },
          },
        },
      ])
      const error = await failure(
        instagramPublishContainer(config, "ig1", "c1"),
      )
      expect(error.uncertain).toBe(false)
    })

    it("reports a container creation 400 with the graph error and no token", async () => {
      const { config } = setup([
        {
          status: 400,
          body: {
            error: {
              message: `Invalid image ${TOKEN}`,
              code: 9004,
              type: "OAuthException",
            },
          },
        },
      ])
      const error = await failure(
        instagramCreateImageContainer(config, "ig1", {
          imageUrl: "u",
          caption: "c",
        }),
      )
      expect(error).toBeInstanceOf(MetaGraphError)
      expect(error.uncertain).toBe(false)
      expect(error.message).toContain("400")
      expect(error.message).toContain("9004")
      expect(error.message).toContain("Invalid image")
      expect(error.message).not.toContain(TOKEN)
    })

    it("treats a successful publish response without an id as uncertain", async () => {
      const { config } = setup([{ body: {} }])
      const error = await failure(
        instagramPublishContainer(config, "ig1", "c1"),
      )
      expect(error.uncertain).toBe(true)
    })
  })
})
