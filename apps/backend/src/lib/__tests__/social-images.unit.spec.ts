import sharp from "sharp"
import {
  CREAM_BACKGROUND,
  MAX_FEED_IMAGES,
  MAX_RENDITION_BYTES,
  uploadSocialRenditions,
} from "../social-images"

const makeSource = async (
  width: number,
  height: number,
  format: "jpeg" | "png" = "jpeg",
  channels: 3 | 4 = 3,
) => {
  const image = sharp({
    create: {
      width,
      height,
      channels,
      background:
        channels === 4
          ? { r: 200, g: 30, b: 30, alpha: 0.5 }
          : { r: 200, g: 30, b: 30 },
    },
  })
  return format === "png"
    ? image.png().toBuffer()
    : image.jpeg({ quality: 90 }).toBuffer()
}

const imageResponse = (buffer: Buffer, contentType = "image/jpeg") => ({
  ok: true,
  status: 200,
  headers: {
    get: (name: string) => (name === "content-type" ? contentType : null),
  },
  arrayBuffer: async () =>
    buffer.buffer.slice(
      buffer.byteOffset,
      buffer.byteOffset + buffer.byteLength,
    ),
})

const makeFileService = () => {
  const created: {
    filename: string
    mimeType: string
    content: string
    access?: string
  }[] = []
  return {
    created,
    createFiles: jest.fn(async (data: any[]) =>
      data.map((file) => {
        created.push(file)
        return { id: file.filename, url: `https://cdn.test/${file.filename}` }
      }),
    ),
  }
}

const toBuffer = (content: string) => Buffer.from(content, "binary")

const corner = async (buffer: Buffer) => {
  const { data } = await sharp(buffer)
    .extract({ left: 0, top: 0, width: 1, height: 1 })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  return [data[0], data[1], data[2]]
}

const creamRgb = () => {
  const hex = CREAM_BACKGROUND.replace("#", "")
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16))
}

const close = (actual: number[], expected: number[]) =>
  actual.every((value, i) => Math.abs(value - expected[i]) <= 3)

describe("uploadSocialRenditions", () => {
  it("uses the storefront surface colour", () => {
    expect(CREAM_BACKGROUND).toBe("#F3EEE5")
    expect(MAX_FEED_IMAGES).toBe(10)
    expect(MAX_RENDITION_BYTES).toBe(8 * 1024 * 1024)
  })

  it.each([
    ["portrait", 1086, 1448],
    ["landscape", 1448, 1086],
    ["square", 1254, 1254],
  ])(
    "renders a contained 1080x1350 feed jpeg and a 1080x1920 story from a %s source",
    async (_name, w, h) => {
      const source = await makeSource(w, h)
      const fetchImpl = jest.fn().mockResolvedValue(imageResponse(source))
      const fileService = makeFileService()

      const result = await uploadSocialRenditions({
        fetchImpl,
        fileService,
        productId: "prod_1",
        imageUrls: ["https://img.test/a.jpg"],
      })

      expect(result).toEqual({
        feed: ["https://cdn.test/social-prod_1-feed-1.jpg"],
        story: "https://cdn.test/social-prod_1-story.jpg",
      })
      const [feed, story] = fileService.created
      expect(feed.filename).toBe("social-prod_1-feed-1.jpg")
      expect(story.filename).toBe("social-prod_1-story.jpg")
      expect(feed.mimeType).toBe("image/jpeg")
      expect(story.mimeType).toBe("image/jpeg")
      expect(feed.access).toBe("public")
      expect(story.access).toBe("public")

      const feedBuffer = toBuffer(feed.content)
      const storyBuffer = toBuffer(story.content)
      const feedMeta = await sharp(feedBuffer).metadata()
      const storyMeta = await sharp(storyBuffer).metadata()
      expect(feedMeta.format).toBe("jpeg")
      expect(storyMeta.format).toBe("jpeg")
      expect([feedMeta.width, feedMeta.height]).toEqual([1080, 1350])
      expect([storyMeta.width, storyMeta.height]).toEqual([1080, 1920])
      expect(feedBuffer.length).toBeLessThan(MAX_RENDITION_BYTES)
      expect(storyBuffer.length).toBeLessThan(MAX_RENDITION_BYTES)
      expect(close(await corner(storyBuffer), creamRgb())).toBe(true)
      if (w >= h) {
        expect(close(await corner(feedBuffer), creamRgb())).toBe(true)
      }
    },
  )

  it("does not crop: the source colour reaches the contained edges", async () => {
    const source = await makeSource(1448, 1086)
    const fetchImpl = jest.fn().mockResolvedValue(imageResponse(source))
    const fileService = makeFileService()
    await uploadSocialRenditions({
      fetchImpl,
      fileService,
      productId: "p",
      imageUrls: ["https://img.test/a.jpg"],
    })
    const feed = await sharp(toBuffer(fileService.created[0].content))
      .extract({ left: 0, top: 337, width: 1, height: 1 })
      .raw()
      .toBuffer()
    expect(close([feed[0], feed[1], feed[2]], [200, 30, 30])).toBe(true)
  })

  it("flattens a transparent png onto the cream background", async () => {
    const source = await makeSource(1000, 1000, "png", 4)
    const fetchImpl = jest
      .fn()
      .mockResolvedValue(imageResponse(source, "image/png"))
    const fileService = makeFileService()
    await uploadSocialRenditions({
      fetchImpl,
      fileService,
      productId: "p",
      imageUrls: ["https://img.test/a.png"],
    })
    const feed = await sharp(toBuffer(fileService.created[0].content))
      .extract({ left: 540, top: 675, width: 1, height: 1 })
      .raw()
      .toBuffer()
    const cream = creamRgb()
    const expected = [
      Math.round((200 + cream[0]) / 2),
      Math.round((30 + cream[1]) / 2),
      Math.round((30 + cream[2]) / 2),
    ]
    expect(close([feed[0], feed[1], feed[2]], expected)).toBe(true)
  })

  it("caps feed renditions at 10, in order, and builds the story from the first image", async () => {
    const source = await makeSource(400, 400)
    const fetchImpl = jest.fn().mockResolvedValue(imageResponse(source))
    const fileService = makeFileService()
    const urls = Array.from(
      { length: 12 },
      (_, i) => `https://img.test/${i}.jpg`,
    )

    const result = await uploadSocialRenditions({
      fetchImpl,
      fileService,
      productId: "prod_9",
      imageUrls: urls,
    })

    expect(result.feed).toHaveLength(10)
    expect(result.feed[0]).toBe("https://cdn.test/social-prod_9-feed-1.jpg")
    expect(result.feed[9]).toBe("https://cdn.test/social-prod_9-feed-10.jpg")
    expect(result.story).toBe("https://cdn.test/social-prod_9-story.jpg")
    expect(fetchImpl).toHaveBeenCalledTimes(10)
    expect(fetchImpl.mock.calls.map((call) => call[0])).toEqual(
      urls.slice(0, 10),
    )
    expect(fileService.created).toHaveLength(11)
  })

  it("fails when there are no images", async () => {
    await expect(
      uploadSocialRenditions({
        fetchImpl: jest.fn(),
        fileService: makeFileService(),
        productId: "p",
        imageUrls: [],
      }),
    ).rejects.toThrow(/no images/i)
  })

  it("fails when a download fails", async () => {
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: false,
      status: 404,
      headers: { get: () => null },
      arrayBuffer: async () => new ArrayBuffer(0),
    })
    const fileService = makeFileService()
    await expect(
      uploadSocialRenditions({
        fetchImpl,
        fileService,
        productId: "p",
        imageUrls: ["https://img.test/a.jpg"],
      }),
    ).rejects.toThrow(/404/)
    expect(fileService.createFiles).not.toHaveBeenCalled()
  })

  it("fails when the fetch rejects", async () => {
    const fetchImpl = jest.fn().mockRejectedValue(new Error("boom"))
    await expect(
      uploadSocialRenditions({
        fetchImpl,
        fileService: makeFileService(),
        productId: "p",
        imageUrls: ["https://img.test/a.jpg"],
      }),
    ).rejects.toThrow(/boom/)
  })

  it("fails when the response is not an image", async () => {
    const fetchImpl = jest
      .fn()
      .mockResolvedValue(
        imageResponse(Buffer.from("<html></html>"), "text/html"),
      )
    await expect(
      uploadSocialRenditions({
        fetchImpl,
        fileService: makeFileService(),
        productId: "p",
        imageUrls: ["https://img.test/a.jpg"],
      }),
    ).rejects.toThrow(/not an image/i)
  })

  it("fails when an image content type lies about undecodable bytes", async () => {
    const fetchImpl = jest
      .fn()
      .mockResolvedValue(imageResponse(Buffer.from("garbage"), "image/jpeg"))
    await expect(
      uploadSocialRenditions({
        fetchImpl,
        fileService: makeFileService(),
        productId: "p",
        imageUrls: ["https://img.test/a.jpg"],
      }),
    ).rejects.toThrow(/not an image/i)
  })
})
