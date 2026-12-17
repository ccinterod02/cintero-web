import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import {
  createProductsWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import { ProductStatus } from "@medusajs/framework/utils"
import sharp from "sharp"

jest.setTimeout(120 * 1000)

delete process.env.INSTAGRAM_USER_ID
process.env.INSTAGRAM_ACCESS_TOKEN = "test-instagram-token"
process.env.META_PAGE_ID = "page1"
process.env.META_PAGE_ACCESS_TOKEN = "test-page-token"
process.env.STOREFRONT_URL = "https://3d.cintero.dev"
delete process.env.TELEGRAM_BOT_TOKEN
delete process.env.TELEGRAM_CHAT_ID

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

medusaIntegrationTestRunner({
  testSuite: ({ getContainer }) => {
    describe("social publishing", () => {
      const realFetch = globalThis.fetch
      let graphCalls: { method: string; path: string; host: string }[]
      let fetchSpy: jest.SpyInstance
      let image: Buffer

      const rows = async () =>
        (getContainer().resolve("social") as any).listSocialPublications({})

      const waitFor = async (predicate: () => Promise<boolean>) => {
        for (let attempt = 0; attempt < 100; attempt++) {
          if (await predicate()) return
          await wait(100)
        }
        throw new Error("condition not reached")
      }

      const createProduct = (status: ProductStatus, handle: string) =>
        createProductsWorkflow(getContainer())
          .run({
            input: {
              products: [
                {
                  title: `Dragon ${handle}`,
                  handle,
                  status,
                  images: [{ url: "https://img.test/dragon.jpg" }],
                  options: [{ title: "Size", values: ["M"] }],
                  variants: [
                    {
                      title: "M",
                      sku: `sku-${handle}`,
                      options: { Size: "M" },
                      prices: [{ currency_code: "eur", amount: 10 }],
                    },
                  ],
                },
              ],
            },
          })
          .then(({ result }) => result[0])

      beforeAll(async () => {
        image = await sharp({
          create: { width: 40, height: 30, channels: 3, background: "#c81e1e" },
        })
          .jpeg()
          .toBuffer()
      })

      beforeEach(() => {
        graphCalls = []
        fetchSpy = jest
          .spyOn(globalThis, "fetch")
          .mockImplementation(async (input: any, init?: any) => {
            const url = String(input)
            if (url.startsWith("https://img.test/")) {
              return new Response(new Uint8Array(image), {
                status: 200,
                headers: { "content-type": "image/jpeg" },
              })
            }
            if (url.startsWith("https://graph.facebook.com/")) {
              const method = init?.method ?? "GET"
              const { host, pathname } = new URL(url)
              const path = pathname.replace(/^\/v[\d.]+/, "")
              graphCalls.push({ method, path, host })
              let body: any = { id: `id-${graphCalls.length}` }
              if (path === "/me/assigned_instagram_accounts")
                body = { data: [{ id: "ig1", username: "cintero3d" }] }
              if (
                method === "GET" &&
                path !== "/me/assigned_instagram_accounts"
              )
                body = { status_code: "FINISHED" }
              if (path.endsWith("/media_publish")) body = { id: "media-1" }
              if (path.endsWith("/photo_stories"))
                body = { success: true, post_id: "story-1" }
              if (path.endsWith("/photos")) {
                const sent = JSON.parse(init.body)
                if (sent.published !== false)
                  body = { id: "ph-1", post_id: "fbpost-1" }
              }
              return new Response(JSON.stringify(body), {
                status: 200,
                headers: { "content-type": "application/json" },
              })
            }
            return realFetch(input, init)
          })
      })

      afterEach(() => {
        fetchSpy.mockRestore()
      })

      it("posts a published product once, never on update, and ignores drafts", async () => {
        await (getContainer().resolve("social") as any).recordBaseline([])

        const draft = await createProduct(ProductStatus.DRAFT, "draft-dragon")
        await wait(1500)
        expect(await rows()).toHaveLength(0)
        expect(graphCalls).toHaveLength(0)

        const product = await createProduct(
          ProductStatus.PUBLISHED,
          "published-dragon",
        )
        await waitFor(async () => {
          const current = await rows()
          return (
            current.length === 4 &&
            current.every((row: any) => row.status === "published")
          )
        })
        const current = await rows()
        expect(current.every((row: any) => row.product_id === product.id)).toBe(
          true,
        )
        expect(
          current.map((row: any) => `${row.channel}/${row.kind}`).sort(),
        ).toEqual([
          "facebook/post",
          "facebook/story",
          "instagram/post",
          "instagram/story",
        ])
        expect(
          graphCalls
            .filter((call) => call.path.startsWith("/ig1/"))
            .every((call) => call.host === "graph.facebook.com"),
        ).toBe(true)
        expect(
          graphCalls
            .filter((call) => call.path.startsWith("/page1/"))
            .every((call) => call.host === "graph.facebook.com"),
        ).toBe(true)
        const callsAfterPublish = graphCalls.length

        await updateProductsWorkflow(getContainer()).run({
          input: {
            selector: { id: product.id },
            update: { title: "Dragon renamed" },
          },
        })
        await wait(1500)
        expect(graphCalls).toHaveLength(callsAfterPublish)
        expect(await rows()).toHaveLength(4)

        await updateProductsWorkflow(getContainer()).run({
          input: {
            selector: { id: draft.id },
            update: { status: ProductStatus.PUBLISHED },
          },
        })
        await waitFor(async () => (await rows()).length === 8)
      })
    })
  },
})
