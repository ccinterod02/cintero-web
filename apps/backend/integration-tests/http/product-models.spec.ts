import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { get } from "node:http"
import { utimes } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import {
  ContainerRegistrationKeys,
  generateJwtToken,
  Modules,
} from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createShippingProfilesWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import cleanProductModels from "../../src/jobs/clean-product-models"
import { Migration20261230005500 } from "../../src/modules/product-model/migrations/Migration20261230005500"
import { takeUploads } from "../../src/lib/product-model-files"

jest.setTimeout(120 * 1000)

const SECRET = "s".repeat(40)
const folder = mkdtempSync(join(tmpdir(), "product-models-"))
process.env.RENDER_SECRET = SECRET
process.env.PRODUCT_MODELS_DIR = folder
process.env.TELEGRAM_BOT_TOKEN = "token"
process.env.TELEGRAM_CHAT_ID = "chat"
process.env.MEDUSA_ADMIN_URL = "https://admin.test/app"

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(50)])
const GLB = Buffer.concat([Buffer.from("glTF"), Buffer.alloc(50)])
const STL = Buffer.from("solid piece")
const VIEWS = ["entera", "frente", "detalle"]

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    describe("product models", () => {
      const realFetch = globalThis.fetch
      let admin: { headers: Record<string, string>; validateStatus: () => true }
      let messages: string[]
      let telegramFails: boolean
      let fetchSpy: jest.SpyInstance

      beforeEach(async () => {
        rmSync(folder, { recursive: true, force: true })
        const container = getContainer()
        const user = await container
          .resolve(Modules.USER)
          .createUsers({ email: "admin@example.invalid" })
        const identity = await container
          .resolve(Modules.AUTH)
          .createAuthIdentities({
            provider_identities: [
              { provider: "emailpass", entity_id: "admin@example.invalid" },
            ],
            app_metadata: { user_id: user.id },
          })
        const token = generateJwtToken(
          {
            actor_id: user.id,
            actor_type: "user",
            auth_identity_id: identity.id,
            app_metadata: { user_id: user.id },
          },
          {
            secret: process.env.JWT_SECRET || "supersecret",
            expiresIn: "1d",
            jwtOptions: {},
          },
        )
        admin = {
          headers: { authorization: `Bearer ${token}` },
          validateStatus: () => true,
        }
        await createShippingProfilesWorkflow(container).run({
          input: { data: [{ name: "Default", type: "default" }] },
        })
        messages = []
        telegramFails = false
        fetchSpy = jest
          .spyOn(globalThis, "fetch")
          .mockImplementation(async (url, init) => {
            if (!String(url).startsWith("https://api.telegram.org/")) {
              return realFetch(url, init)
            }
            if (telegramFails) throw new Error("Telegram is down")
            messages.push(JSON.parse(String(init?.body)).text)
            return new Response("{}")
          })
      })

      afterEach(() => fetchSpy.mockRestore())
      afterAll(() => rmSync(folder, { recursive: true, force: true }))

      const upload = async (content: Buffer = STL) => {
        const { status, data } = await api.post(
          "/admin/product-models/files",
          content,
          {
            ...admin,
            headers: {
              ...admin.headers,
              "content-type": "application/octet-stream",
            },
          },
        )
        expect(status).toBe(201)
        return data.file as string
      }

      const request = async (changes = {}) => ({
        title: "Ciervo",
        parts: [
          { file: await upload(), material: "cuerpo" },
          { file: await upload(), material: "astas" },
        ],
        combinations: [
          {
            name: "Marfil y cacao",
            colors: { cuerpo: "blanco-marfil", astas: "marron-cacao" },
          },
          {
            name: "Carbón",
            colors: { cuerpo: "carbon", astas: "carbon" },
          },
        ],
        sizes: [
          { height: 15, price: 20 },
          { height: 22.5, price: 35.5 },
        ],
        ...changes,
      })

      const create = async (changes = {}) =>
        api.post("/admin/product-models", await request(changes), admin)

      const readProduct = async (id: string) => {
        const { data } = await getContainer()
          .resolve("query")
          .graph({
            entity: "product",
            fields: [
              "*",
              "images.*",
              "options.title",
              "options.values.*",
              "variants.*",
              "variants.prices.*",
              "variants.options.value",
              "variants.images.url",
              "sales_channels.id",
              "shipping_profile.id",
            ],
            filters: { id },
          })
        return data[0] as any
      }

      const state = async (id: string) =>
        (await api.get(`/admin/product-models/${id}`, admin)).data

      const worker = async (
        method: string,
        path: string,
        data?: unknown,
        lease = "",
        type?: string,
      ) =>
        api.request({
          method,
          url: `/render/jobs/${path}`,
          data,
          headers: {
            authorization: `Bearer ${SECRET}`,
            "x-render-lease": lease,
            ...(type ? { "content-type": type } : {}),
          },
          validateStatus: () => true,
        })

      const render = async (beforeCompleting = async () => {}) => {
        const { data: job } = await worker("POST", "claim")
        for (const { id } of job.combinations) {
          for (const view of VIEWS) {
            await worker(
              "PUT",
              `${job.id}/photos/${id}/${view}`,
              JPEG,
              job.lease,
              "image/jpeg",
            )
          }
        }
        await worker(
          "PUT",
          `${job.id}/model`,
          GLB,
          job.lease,
          "model/gltf-binary",
        )
        await beforeCompleting()
        const complete = () =>
          worker(
            "POST",
            `${job.id}/complete`,
            { size: { width: 100, depth: 80, height: 200 } },
            job.lease,
          )
        return { job, complete, answer: await complete() }
      }

      const setStatus = (id: string, status: string) =>
        updateProductsWorkflow(getContainer()).run({
          input: { products: [{ id, status: status as never }] },
        })

      const later = async (time = "11 minutes") => {
        await getContainer()
          .resolve(ContainerRegistrationKeys.PG_CONNECTION)
          .raw(
            "update product_model set updated_at = now() - cast(? as interval)",
            [time],
          )
        return worker("POST", "claim")
      }

      it("is only for administrators", async () => {
        const anonymous = { validateStatus: () => true }
        const answers = await Promise.all([
          api.post("/admin/product-models", {}, anonymous),
          api.post("/admin/product-models/files", STL, anonymous),
          api.get("/admin/product-models/palette", anonymous),
        ])
        expect(answers.map(({ status }) => status)).toEqual([401, 401, 401])
      })

      it("lists the colours that can be printed", async () => {
        const { data } = await api.get("/admin/product-models/palette", admin)

        expect(data.colors).toHaveLength(16)
        expect(data.colors[0]).toEqual({
          slug: "blanco-marfil",
          name: "Blanco marfil",
          material: "PLA mate",
          hex: "F1EBDF",
          roughness: 0.62,
        })
      })

      it("creates a draft that can be sold as it is", async () => {
        const { status, data } = await create()

        expect(status).toBe(201)
        const product = await readProduct(data.product_id)
        expect(product).toEqual(
          expect.objectContaining({ title: "Ciervo", status: "draft" }),
        )
        expect(product.sales_channels).toHaveLength(1)
        expect(product.shipping_profile).toEqual({ id: expect.any(String) })
        const variants = product.variants.map((variant: any) => ({
          options: variant.options.map(({ value }: any) => value).sort(),
          price: variant.prices.map((price: any) => [
            price.currency_code,
            price.amount,
          ]),
          height: variant.height,
          stock: variant.manage_inventory,
        }))
        expect(variants).toHaveLength(4)
        expect(variants).toEqual(
          expect.arrayContaining([
            {
              options: ["15 cm", "Marfil y cacao"],
              price: [["eur", 20]],
              height: 15,
              stock: false,
            },
            {
              options: ["22,5 cm", "Carbón"],
              price: [["eur", 35.5]],
              height: 22.5,
              stock: false,
            },
          ]),
        )
        const color = product.options.find(
          ({ title }: any) => title === "Color",
        )
        expect(
          Object.fromEntries(
            color.values.map(({ value, metadata }: any) => [value, metadata]),
          ),
        ).toEqual({
          "Marfil y cacao": { hex: "#F1EBDF", hexes: ["#F1EBDF", "#6F5034"] },
          Carbón: { hex: "#2B2B2D", hexes: ["#2B2B2D"] },
        })
      })

      it("queues the render with the originals out of public reach", async () => {
        const { data } = await create()

        expect(await state(data.product_id)).toEqual({
          status: "queued",
          error: null,
          photos: 0,
          total: 6,
          viewer: true,
          applied: false,
        })
        const { data: job } = await worker("POST", "claim")
        expect(job.combinations[0]).toEqual({
          id: "c0",
          materials: {
            cuerpo: { hex: "F1EBDF", roughness: 0.62 },
            astas: { hex: "6F5034", roughness: 0.38 },
          },
        })
        expect(
          (
            await worker(
              "GET",
              `${job.id}/parts/${job.parts[1].id}`,
              undefined,
              job.lease,
            )
          ).data,
        ).toBe(STL.toString())
        expect(readdirSync(join(folder, "uploads"))).toEqual([])
      })

      it("refuses requests that make no sense and creates nothing", async () => {
        const part = async () => ({ file: await upload(), material: "cuerpo" })
        const plain = { name: "Carbón", colors: { cuerpo: "carbon" } }
        const single = async (changes: object) =>
          create({
            parts: [await part()],
            combinations: [plain],
            ...changes,
          })
        const answers = [
          await single({ title: " " }),
          await single({ parts: [] }),
          await single({
            parts: [{ file: "../../secret", material: "cuerpo" }],
          }),
          await single({
            parts: [{ file: "part-missing.stl", material: "cuerpo" }],
          }),
          await single({ combinations: [] }),
          await single({ combinations: [plain, plain] }),
          await single({ combinations: [{ name: "X", colors: {} }] }),
          await single({
            combinations: [{ name: "X", colors: { cuerpo: "unknown" } }],
          }),
          await single({ sizes: [] }),
          await single({ sizes: [{ height: 0, price: 5 }] }),
          await single({ sizes: [{ height: 10, price: 0 }] }),
          await single({
            sizes: [
              { height: 10, price: 5 },
              { height: 10, price: 6 },
            ],
          }),
        ]

        expect(answers.map(({ status }) => status)).toEqual(
          answers.map(() => 400),
        )
        const { data } = await getContainer()
          .resolve("query")
          .graph({ entity: "product", fields: ["id"] })
        expect(data).toEqual([])
        expect((await worker("POST", "claim")).status).toBe(204)
      })

      it("gives the files back when the product cannot be created", async () => {
        await create()
        const body = await request()

        const { status } = await api.post("/admin/product-models", body, admin)

        expect(status).toBeGreaterThanOrEqual(400)
        expect(readdirSync(join(folder, "uploads")).sort()).toEqual(
          body.parts.map(({ file }) => file).sort(),
        )
        await worker("POST", "claim")
        expect((await worker("POST", "claim")).status).toBe(204)
      })

      it("forgets files uploaded long ago and never used", async () => {
        const old = await upload()
        const longAgo = new Date(Date.now() - 25 * 60 * 60 * 1000)
        await utimes(join(folder, "uploads", old), longAgo, longAgo)

        const fresh = await upload()

        expect(existsSync(join(folder, "uploads", old))).toBe(false)
        expect(existsSync(join(folder, "uploads", fresh))).toBe(true)
      })

      it("keeps an upload when an old file vanishes during the cleanup", async () => {
        await upload()
        symlinkSync(join(folder, "gone"), join(folder, "uploads", "vanished"))

        const fresh = await upload()

        expect(existsSync(join(folder, "uploads", fresh))).toBe(true)
      })

      it("puts the files back when one of them cannot be taken", async () => {
        const file = await upload()

        await expect(
          takeUploads("pmodel_test", [file, "part-missing.stl"]),
        ).rejects.toThrow("ENOENT")

        expect(readdirSync(join(folder, "uploads"))).toEqual([file])
        expect(existsSync(join(folder, "pmodel_test"))).toBe(false)
      })

      it("fills the draft with photos and sizes and tells the owner", async () => {
        const { data } = await create()

        const { answer } = await render()

        expect(answer.status).toBe(204)
        const product = await readProduct(data.product_id)
        expect(product.images).toHaveLength(6)
        expect(product.thumbnail).toBe(
          product.images.sort((a: any, b: any) => a.rank - b.rank)[0].url,
        )
        const small = product.variants.find(
          (variant: any) =>
            variant.height === 15 &&
            variant.options.some(({ value }: any) => value === "Carbón"),
        )
        expect(small).toEqual(
          expect.objectContaining({ width: 7.5, length: 6, height: 15 }),
        )
        expect(small.images).toHaveLength(3)
        expect(
          small.images.every(({ url }: any) => url.includes("carbon")),
        ).toBe(true)
        expect(await state(data.product_id)).toEqual(
          expect.objectContaining({
            status: "ready",
            photos: 6,
            applied: true,
          }),
        )
        expect(messages).toEqual([
          `Fotos listas: Ciervo\n6 fotos añadidas al borrador\n\nhttps://admin.test/app/products/${data.product_id}`,
        ])
      })

      it("adds the photos once and keeps the owner's own", async () => {
        const { data } = await create()
        const own = "https://img.test/own.jpg"

        const { complete } = await render(async () => {
          await updateProductsWorkflow(getContainer()).run({
            input: {
              products: [
                { id: data.product_id, images: [{ url: own }], thumbnail: own },
              ],
            },
          })
        })
        await complete()

        const product = await readProduct(data.product_id)
        expect(product.images).toHaveLength(7)
        expect(product.thumbnail).toBe(own)
        expect(messages).toHaveLength(1)
      })

      it("does not repeat photos when a delivery stopped halfway", async () => {
        const { data } = await create()
        const { complete } = await render()
        const before = await readProduct(data.product_id)
        await getContainer()
          .resolve(ContainerRegistrationKeys.PG_CONNECTION)
          .raw("update product_model set applied_at = null")

        const { status } = await complete()

        expect(status).toBe(204)
        const after = await readProduct(data.product_id)
        const urls = (images: any[]) => images.map(({ url }) => url).sort()
        expect(urls(after.images)).toEqual(urls(before.images))
        for (const variant of after.variants) {
          expect(urls(variant.images)).toEqual(
            urls(
              before.variants.find(({ id }: any) => id === variant.id).images,
            ),
          )
        }
        const links = await getContainer()
          .resolve(ContainerRegistrationKeys.PG_CONNECTION)
          .raw(
            "select count(*)::int as total from product_variant_product_image where deleted_at is null",
          )
        expect(links.rows[0].total).toBe(12)
        expect((await state(data.product_id)).applied).toBe(true)
      })

      it("keeps a photo the owner adds during the delivery", async () => {
        const { data } = await create()
        const own = "https://img.test/own.jpg"
        const files = getContainer().resolve(Modules.FILE)
        const save = files.createFiles.bind(files)
        const spy = jest
          .spyOn(files, "createFiles")
          .mockImplementationOnce(async (input: any): Promise<any> => {
            await updateProductsWorkflow(getContainer()).run({
              input: {
                products: [
                  {
                    id: data.product_id,
                    images: [{ url: own }],
                    thumbnail: own,
                  },
                ],
              },
            })
            return save(input)
          })

        await render()
        spy.mockRestore()

        const product = await readProduct(data.product_id)
        expect(product.images.map(({ url }: any) => url)).toContain(own)
        expect(product.images).toHaveLength(7)
        expect(product.thumbnail).toBe(own)
      })

      it("finishes a delivery that failed without help and leaves no spare files", async () => {
        const { data } = await create()
        const files = getContainer().resolve(Modules.FILE)
        const save = files.createFiles.bind(files)
        const saved: string[] = []
        const removed: string[] = []
        const remove = files.deleteFiles.bind(files)
        const saving = jest
          .spyOn(files, "createFiles")
          .mockImplementation(async (input: any) => {
            if (saved.length === 2) throw new Error("The disk is full")
            const result = await save(input)
            saved.push((result as any)[0].id)
            return result as any
          })
        const removing = jest
          .spyOn(files, "deleteFiles")
          .mockImplementation(async (ids: any) => {
            removed.push(...[ids].flat())
            return remove(ids)
          })
        const { answer } = await render()
        saving.mockRestore()
        removing.mockRestore()
        expect(answer.status).toBe(500)
        expect(removed.sort()).toEqual(saved.sort())

        expect((await worker("POST", "claim")).status).toBe(204)
        expect((await state(data.product_id)).applied).toBe(false)

        expect((await later()).status).toBe(204)

        expect((await state(data.product_id)).applied).toBe(true)
        expect((await readProduct(data.product_id)).images).toHaveLength(6)
        expect(messages).toHaveLength(1)
      })

      it("waits for the owner when the product is already published", async () => {
        const { data } = await create()

        await render(async () => {
          await setStatus(data.product_id, "published")
        })

        expect((await readProduct(data.product_id)).images).toEqual([])
        expect(await state(data.product_id)).toEqual(
          expect.objectContaining({ status: "ready", applied: false }),
        )
        expect(messages[0]).toContain("ya está publicado")

        await later()
        expect(messages).toHaveLength(1)
        expect((await state(data.product_id)).applied).toBe(false)

        const { status } = await api.post(
          `/admin/product-models/${data.product_id}/apply`,
          {},
          admin,
        )

        expect(status).toBe(200)
        expect((await readProduct(data.product_id)).images).toHaveLength(6)
      })

      it("measures with the height the owner sets during the delivery", async () => {
        const { data } = await create()
        const { variants } = await readProduct(data.product_id)
        const { id } = variants.find(({ height }: any) => height === 15)
        const files = getContainer().resolve(Modules.FILE)
        const save = files.createFiles.bind(files)
        const saving = jest
          .spyOn(files, "createFiles")
          .mockImplementationOnce(async (input: any): Promise<any> => {
            await api.post(
              `/admin/products/${data.product_id}/variants/${id}`,
              { height: 30 },
              admin,
            )
            return save(input)
          })

        await render()
        saving.mockRestore()

        const product = await readProduct(data.product_id)
        expect(product.variants.find((one: any) => one.id === id)).toEqual(
          expect.objectContaining({ height: 30, width: 15, length: 12 }),
        )
      })

      it("tells the owner once when the render service repeats the end", async () => {
        const { data } = await create()

        const { complete } = await render(async () => {
          await setStatus(data.product_id, "published")
        })
        await complete()

        expect(messages).toHaveLength(1)
      })

      it.each(["draft", "published"])(
        "tells the owner of a %s product later when the message is not sent",
        async (status) => {
          const { data } = await create()
          telegramFails = true
          await render(async () => {
            await setStatus(data.product_id, status)
          })
          expect(messages).toEqual([])

          telegramFails = false
          await later()
          await later()

          expect(messages).toHaveLength(1)
          expect(messages[0]).toContain("Fotos listas: Ciervo")
        },
      )

      it("does not announce again what was delivered before the update", async () => {
        await create()
        await render()
        const database = getContainer().resolve(
          ContainerRegistrationKeys.PG_CONNECTION,
        )
        const migration = new Migration20261230005500(
          undefined as never,
          undefined as never,
        )
        await migration.down()
        await migration.up()
        for (const query of migration.getQueries()) {
          await database.raw(String(query))
        }

        await later()

        expect(messages).toHaveLength(1)
      })

      it("waits longer each time, gives up and tells the owner", async () => {
        const { data } = await create()
        const files = getContainer().resolve(Modules.FILE)
        const saving = jest
          .spyOn(files, "createFiles")
          .mockRejectedValue(new Error("The disk is full"))
        await render()
        await later()
        expect(saving).toHaveBeenCalledTimes(2)
        await later()
        expect(saving).toHaveBeenCalledTimes(2)

        for (let i = 0; i < 6; i++) await later("1 day")

        expect(saving).toHaveBeenCalledTimes(6)
        saving.mockRestore()
        expect(messages).toHaveLength(1)
        expect(messages[0]).toContain("No se han podido añadir las fotos")
        const { status } = await api.post(
          `/admin/product-models/${data.product_id}/apply`,
          {},
          admin,
        )
        expect(status).toBe(200)
        expect((await readProduct(data.product_id)).images).toHaveLength(6)
      })

      it("asks first when the product is published during the delivery", async () => {
        const { data } = await create()
        const files = getContainer().resolve(Modules.FILE)
        const save = files.createFiles.bind(files)
        const saving = jest
          .spyOn(files, "createFiles")
          .mockImplementationOnce(async (input: any): Promise<any> => {
            await setStatus(data.product_id, "published")
            return save(input)
          })
        const removing = jest.spyOn(files, "deleteFiles")

        await render()
        saving.mockRestore()

        expect(removing.mock.calls.flat(2)).toHaveLength(6)
        removing.mockRestore()
        expect((await readProduct(data.product_id)).images).toEqual([])
        expect((await state(data.product_id)).applied).toBe(false)
        expect(messages).toHaveLength(1)
        expect(messages[0]).toContain("ya está publicado")
      })

      it("keeps the first error when the cleanup fails too", async () => {
        await create()
        const files = getContainer().resolve(Modules.FILE)
        const saving = jest
          .spyOn(files, "createFiles")
          .mockRejectedValue(new Error("The disk is full"))
        const removing = jest
          .spyOn(files, "deleteFiles")
          .mockRejectedValue(new Error("The cleanup failed"))
        const logged = jest.spyOn(
          getContainer().resolve(ContainerRegistrationKeys.LOGGER),
          "error",
        )

        await render()

        const errors = logged.mock.calls.flat().map(String).join()
        for (const spy of [saving, removing, logged]) spy.mockRestore()
        expect(errors).toContain("The disk is full")
      })

      describe("in the shop", () => {
        const shopKey = async (channel?: string) => {
          const container = getContainer()
          const [store] = await container.resolve(Modules.STORE).listStores()
          const {
            result: [key],
          } = await createApiKeysWorkflow(container).run({
            input: {
              api_keys: [
                { title: "Shop", type: "publishable", created_by: "" },
              ],
            },
          })
          await linkSalesChannelsToApiKeyWorkflow(container).run({
            input: {
              id: key.id,
              add: [channel ?? store.default_sales_channel_id!],
            },
          })
          return key.token
        }

        const visit = async (path: string, key: string) =>
          api.get(`/store/product-models/${path}`, {
            headers: { "x-publishable-api-key": key },
            responseType: path.endsWith("/file") ? "arraybuffer" : "json",
            validateStatus: () => true,
          })

        it("serves the model of a published product", async () => {
          const { data } = await create()
          await render()
          await setStatus(data.product_id, "published")
          const key = await shopKey()

          const model = await visit(data.product_id, key)
          const file = await visit(`${data.product_id}/file`, key)

          const product = await readProduct(data.product_id)
          const charcoal = product.variants.find(({ title }: any) =>
            title.startsWith("Carbón"),
          )
          expect(model.status).toBe(200)
          expect(model.data.model).toEqual({
            version: expect.stringMatching(/^[0-9a-f-]{36}$/),
            size: { width: 100, depth: 80, height: 200 },
            finishes: expect.objectContaining({
              [charcoal.id]: {
                cuerpo: { hex: "#2B2B2D", roughness: expect.any(Number) },
                astas: { hex: "#2B2B2D", roughness: expect.any(Number) },
              },
            }),
          })
          expect(Object.keys(model.data.model.finishes)).toHaveLength(4)
          expect(file.status).toBe(200)
          expect(file.headers["content-type"]).toBe("model/gltf-binary")
          expect(file.headers.etag).toBe(`"${model.data.model.version}"`)
          expect(Buffer.from(file.data)).toEqual(GLB)
        })

        it("does not count a customer who leaves as an error", async () => {
          const { data } = await create()
          const { job } = await render()
          await setStatus(data.product_id, "published")
          const key = await shopKey()
          const piece = join(folder, job.id)
          const file = readdirSync(piece).find((name) => name.endsWith(".glb"))!
          writeFileSync(join(piece, file), Buffer.alloc(30 * 1024 * 1024))
          const logged = jest.spyOn(
            getContainer().resolve(ContainerRegistrationKeys.LOGGER),
            "error",
          )

          await new Promise<void>((done) => {
            get(
              `${api.defaults.baseURL}/store/product-models/${data.product_id}/file`,
              { headers: { "x-publishable-api-key": key } },
              (answer) =>
                answer.once("data", () => {
                  answer.destroy()
                  done()
                }),
            )
          })
          await new Promise((done) => setTimeout(done, 500))

          const codes = logged.mock.calls
            .flat()
            .map((error: any) => error?.code)
          logged.mockRestore()
          expect(codes).not.toContain("ERR_STREAM_PREMATURE_CLOSE")
        })

        it("hides everything the shop should not show", async () => {
          const { data } = await create()
          const key = await shopKey()
          const answers = async (token = key) => [
            (await visit(data.product_id, token)).status,
            (await visit(`${data.product_id}/file`, token)).status,
          ]
          await setStatus(data.product_id, "published")
          expect(await answers()).toEqual([404, 404])

          await render()
          expect(await answers()).toEqual([200, 200])

          const channel = await getContainer()
            .resolve(Modules.SALES_CHANNEL)
            .createSalesChannels({ name: "Other" })
          expect(await answers(await shopKey(channel.id))).toEqual([404, 404])

          await setStatus(data.product_id, "draft")
          expect(await answers()).toEqual([404, 404])
        })

        it("hides the model when the viewer is off", async () => {
          const { data } = await create({ viewer: false })
          await render()
          await setStatus(data.product_id, "published")
          const key = await shopKey()

          expect((await visit(data.product_id, key)).status).toBe(404)
          expect((await visit(`${data.product_id}/file`, key)).status).toBe(404)
        })
      })

      it("tells the owner why a render failed and tries again when asked", async () => {
        const { data } = await create()
        const { data: job } = await worker("POST", "claim")
        await worker(
          "POST",
          `${job.id}/fail`,
          { error: "The piece is flat", permanent: true },
          job.lease,
        )

        expect(messages[0]).toContain("Ciervo")
        expect(messages[0]).toContain("The piece is flat")
        const { status } = await api.post(
          `/admin/product-models/${data.product_id}/retry`,
          {},
          admin,
        )
        expect(status).toBe(200)
        expect((await state(data.product_id)).status).toBe("queued")
      })

      it("tells the owner later about a failure when the message is not sent", async () => {
        await create()
        const { data: job } = await worker("POST", "claim")
        telegramFails = true
        await worker(
          "POST",
          `${job.id}/fail`,
          { error: "The piece is flat", permanent: true },
          job.lease,
        )

        telegramFails = false
        await later()
        await later("1 day")

        expect(messages).toHaveLength(1)
        expect(messages[0]).toContain("The piece is flat")
      })

      it("announces the photos of a render that failed before", async () => {
        const { data } = await create()
        const { data: job } = await worker("POST", "claim")
        await worker(
          "POST",
          `${job.id}/fail`,
          { error: "The piece is flat", permanent: true },
          job.lease,
        )
        await api.post(
          `/admin/product-models/${data.product_id}/retry`,
          {},
          admin,
        )

        await render()

        expect(messages).toHaveLength(2)
        expect(messages[1]).toContain("Fotos listas: Ciervo")
      })

      it("does not bother the owner with failures that will be retried", async () => {
        await create()
        const { data: job } = await worker("POST", "claim")

        await worker(
          "POST",
          `${job.id}/fail`,
          { error: "Blender failed", permanent: false },
          job.lease,
        )

        expect(messages).toEqual([])
      })

      it("drops the job and its files with the product", async () => {
        const { data } = await create()
        const { data: job } = await worker("POST", "claim")

        await api.delete(`/admin/products/${data.product_id}`, admin)
        for (let i = 0; i < 50 && existsSync(join(folder, job.id)); i++) {
          await new Promise((done) => setTimeout(done, 100))
        }

        expect(existsSync(join(folder, job.id))).toBe(false)
        expect(
          (await worker("POST", `${job.id}/heartbeat`, undefined, job.lease))
            .status,
        ).toBe(409)
      })

      it("cleans the files that a deletion left behind", async () => {
        const { data } = await create()
        const { data: job } = await worker("POST", "claim")
        const old = new Date(Date.now() - 25 * 60 * 60 * 1000)
        for (const name of ["pmodel_old", "pmodel_new", "other"]) {
          mkdirSync(join(folder, name))
          writeFileSync(join(folder, name, "part.stl"), STL)
        }
        for (const name of [job.id, "pmodel_old", "other", "uploads"]) {
          await utimes(join(folder, name), old, old)
        }

        await cleanProductModels(getContainer())

        expect(readdirSync(folder).sort()).toEqual(
          [job.id, "pmodel_new", "other", "uploads"].sort(),
        )
        expect((await state(data.product_id)).status).toBe("rendering")
      })

      it("cleans the other files when one folder cannot be removed", async () => {
        const old = new Date(Date.now() - 25 * 60 * 60 * 1000)
        const stuck = join(folder, "pmodel_a", "inside")
        for (const name of ["pmodel_a", "pmodel_b"]) {
          mkdirSync(join(folder, name, "inside"), { recursive: true })
          writeFileSync(join(folder, name, "inside", "part.stl"), STL)
          await utimes(join(folder, name), old, old)
        }
        chmodSync(stuck, 0o500)

        await cleanProductModels(getContainer())

        chmodSync(stuck, 0o700)
        expect(existsSync(join(folder, "pmodel_a"))).toBe(true)
        expect(existsSync(join(folder, "pmodel_b"))).toBe(false)
        rmSync(join(folder, "pmodel_a"), { recursive: true })
      })

      it("says so when the models folder cannot be read", async () => {
        const file = `${folder}-file`
        writeFileSync(file, "")
        process.env.PRODUCT_MODELS_DIR = file

        const cleaning = cleanProductModels(getContainer())
        process.env.PRODUCT_MODELS_DIR = folder

        await expect(cleaning).rejects.toThrow("ENOTDIR")
        rmSync(file)
      })

      it("has nothing to clean before the first model", async () => {
        await expect(cleanProductModels(getContainer())).resolves.not.toThrow()
      })

      it("knows nothing about products made by hand", async () => {
        const answers = await Promise.all([
          api.get("/admin/product-models/prod_other", admin),
          api.post("/admin/product-models/prod_other/retry", {}, admin),
          api.post("/admin/product-models/prod_other/apply", {}, admin),
        ])
        expect(answers.map(({ status }) => status)).toEqual([404, 404, 404])
      })
    })
  },
})
