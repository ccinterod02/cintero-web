import { moduleIntegrationTestRunner } from "@medusajs/test-utils"
import { PRODUCT_MODEL_MODULE } from ".."
import { ProductModel } from "../models/product-model"
import ProductModelModuleService, { MAX_ATTEMPTS } from "../service"

jest.setTimeout(60000)

const request = (productId: string) => ({
  product_id: productId,
  parts: [{ id: "body", material: "body", file: "body.stl" }],
  combinations: [
    {
      id: "red",
      name: "Red",
      variant_ids: [],
      materials: { body: { hex: "FF0000", roughness: 0.6 } },
    },
    {
      id: "blue",
      name: "Blue",
      variant_ids: [],
      materials: { body: { hex: "0000FF", roughness: 0.6 } },
    },
  ],
  views: { entera: 35, width: 700 },
})

const size = { width: 10, depth: 20, height: 30 }

moduleIntegrationTestRunner<ProductModelModuleService>({
  moduleName: PRODUCT_MODEL_MODULE,
  moduleModels: [ProductModel],
  resolve: "./src/modules/product-model",
  testSuite: ({ service }) => {
    const enqueue = (productId = "prod_1") =>
      service.enqueue(request(productId))
    const read = (id: string) => service.retrieveProductModel(id)
    const expireLease = (id: string) =>
      service.updateProductModels({
        id,
        lease_expires_at: new Date(Date.now() - 1000),
      })

    describe("claiming", () => {
      it("returns nothing when the queue is empty", async () => {
        expect(await service.claim()).toBeNull()
      })

      it("hands out the oldest job with a lease", async () => {
        const first = await enqueue("prod_1")
        await enqueue("prod_2")

        const job = (await service.claim())!

        expect(job).toEqual(
          expect.objectContaining({
            id: first.id,
            status: "rendering",
            attempts: 1,
            photos: {},
            ...request("prod_1"),
          }),
        )
        expect(job.lease).toEqual(expect.any(String))
      })

      it("gives one job to only one of several workers", async () => {
        await enqueue()

        const claims = await Promise.all(
          Array.from({ length: 5 }, () => service.claim()),
        )

        expect(claims.filter(Boolean)).toHaveLength(1)
      })

      it("hands out an abandoned job again and locks out its old worker", async () => {
        await enqueue()
        const old = (await service.claim())!
        expect(await service.claim()).toBeNull()
        await expireLease(old.id)

        const renewed = (await service.claim())!

        expect(renewed.id).toBe(old.id)
        expect(renewed.lease).not.toBe(old.lease)
        expect(await service.heartbeat(old.id, old.lease!)).toBe(false)
        expect(await service.heartbeat(old.id, renewed.lease!)).toBe(true)
      })

      it("keeps a job whose worker sends heartbeats", async () => {
        await enqueue()
        const job = (await service.claim())!
        await expireLease(job.id)

        expect(await service.heartbeat(job.id, job.lease!)).toBe(true)

        expect(await service.claim()).toBeNull()
      })
    })

    describe("giving up", () => {
      const abandon = async (times: number) => {
        for (let attempt = 0; attempt < times; attempt++) {
          const job = (await service.claim())!
          await expireLease(job.id)
        }
      }

      it("fails a job abandoned too many times", async () => {
        const { id } = await enqueue()
        await abandon(MAX_ATTEMPTS)

        const given = await service.failAbandoned()

        expect(given.map((job) => job.id)).toEqual([id])
        expect(await service.failAbandoned()).toEqual([])
        expect(await service.claim()).toBeNull()
        expect((await read(id)).status).toBe("failed")
      })

      it("starts counting again when a photo arrives", async () => {
        await enqueue()
        await abandon(MAX_ATTEMPTS - 1)
        const job = (await service.claim())!
        await service.recordPhoto(job.id, job.lease!, "red", "entera", "a.jpg")
        await expireLease(job.id)

        expect(await service.failAbandoned()).toEqual([])
        expect((await service.claim())!.attempts).toBe(1)
      })
    })

    describe("deliveries", () => {
      it("remembers each photo and the model for the next worker", async () => {
        await enqueue()
        const job = (await service.claim())!
        await service.recordPhoto(job.id, job.lease!, "red", "entera", "a.jpg")
        await service.recordPhoto(job.id, job.lease!, "blue", "entera", "b.jpg")
        await service.recordPhoto(job.id, job.lease!, "red", "entera", "c.jpg")
        await service.recordModel(job.id, job.lease!, "m.glb")
        await expireLease(job.id)

        expect(await service.claim()).toEqual(
          expect.objectContaining({
            photos: { "red/entera": "c.jpg", "blue/entera": "b.jpg" },
            model_file: "m.glb",
          }),
        )
      })

      it("tells which file a new delivery replaces", async () => {
        await enqueue()
        const { id, lease } = (await service.claim())!
        const photo = (file: string) =>
          service.recordPhoto(id, lease!, "red", "entera", file)

        const answers = [
          await photo("a.jpg"),
          await photo("b.jpg"),
          await service.recordModel(id, lease!, "a.glb"),
          await service.recordModel(id, lease!, "b.glb"),
        ]

        expect(answers).toEqual([
          { replaced: null },
          { replaced: "a.jpg" },
          { replaced: null },
          { replaced: "a.glb" },
        ])
      })

      it("rejects a photo nobody asked for", async () => {
        await enqueue()
        const job = (await service.claim())!

        await expect(
          service.recordPhoto(job.id, job.lease!, "green", "entera", "a.jpg"),
        ).rejects.toThrow("green/entera")
        await expect(
          service.recordPhoto(job.id, job.lease!, "red", "width", "a.jpg"),
        ).rejects.toThrow("red/width")
      })

      it("ignores deliveries without the current lease", async () => {
        const { id } = await enqueue()
        await service.claim()

        expect(
          await service.recordPhoto(id, "stale", "red", "entera", "a.jpg"),
        ).toBeNull()
        expect(await service.recordModel(id, "stale", "m.glb")).toBeNull()
        expect(await service.complete(id, "stale", size)).toBeNull()
        expect(await service.fail(id, "stale", "no", true)).toBeNull()
        expect(await read(id)).toEqual(
          expect.objectContaining({
            status: "rendering",
            photos: {},
            model_file: null,
          }),
        )
      })
    })

    describe("finishing", () => {
      const deliverAll = async () => {
        await enqueue()
        const job = (await service.claim())!
        for (const combination of ["red", "blue"]) {
          for (const view of ["entera", "frente", "detalle"]) {
            const file = `${combination}-${view}.jpg`
            await service.recordPhoto(
              job.id,
              job.lease!,
              combination,
              view,
              file,
            )
          }
        }
        await service.recordModel(job.id, job.lease!, "m.glb")
        return job
      }

      it("is ready once everything has been delivered", async () => {
        const job = await deliverAll()

        expect(await service.complete(job.id, job.lease!, size)).toEqual(
          expect.objectContaining({ status: "ready", size, error: null }),
        )
        expect(await service.claim()).toBeNull()
      })

      it("accepts the same completion twice", async () => {
        const job = await deliverAll()
        await service.complete(job.id, job.lease!, size)

        expect(await service.complete(job.id, job.lease!, size)).toEqual(
          expect.objectContaining({ status: "ready" }),
        )
      })

      it("refuses to finish with something missing", async () => {
        await enqueue()
        const job = (await service.claim())!
        await service.recordModel(job.id, job.lease!, "m.glb")
        await service.recordPhoto(job.id, job.lease!, "red", "entera", "a.jpg")

        await expect(
          service.complete(job.id, job.lease!, size),
        ).rejects.toThrow(
          "red/frente, red/detalle, blue/entera, blue/frente, blue/detalle",
        )
        expect((await read(job.id)).status).toBe("rendering")
      })

      it("queues a passing failure again and keeps a permanent one", async () => {
        await enqueue()
        const first = (await service.claim())!

        expect(
          await service.fail(first.id, first.lease!, "Blender failed", false),
        ).toEqual(
          expect.objectContaining({
            status: "queued",
            error: "Blender failed",
          }),
        )
        const second = (await service.claim())!
        expect(
          await service.fail(second.id, second.lease!, "flat", true),
        ).toEqual(expect.objectContaining({ status: "failed", error: "flat" }))
        expect(await service.claim()).toBeNull()
      })

      it("fails for good after too many passing failures", async () => {
        const { id } = await enqueue()
        for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
          const job = (await service.claim())!
          await service.fail(job.id, job.lease!, "Blender failed", false)
        }

        expect((await read(id)).status).toBe("failed")
      })

      it("does not take an old notice for a later failure", async () => {
        await service.enqueue(request("prod_1"))
        const failAgain = async () => {
          const job = await service.claim()
          return service.fail(job!.id, job!.lease!, "Flat", true)
        }
        const first = await failAgain()
        await service.retry(first!.id)
        const second = await failAgain()

        await service.markNotified(first!)
        expect((await service.ofProduct("prod_1"))!.notified_at).toBeNull()

        await service.markNotified(second!)
        expect((await service.ofProduct("prod_1"))!.notified_at).not.toBeNull()
      })

      it("runs a failed job again when the owner asks", async () => {
        await enqueue()
        const job = (await service.claim())!
        await service.recordPhoto(job.id, job.lease!, "red", "entera", "a.jpg")
        expect(await service.retry(job.id)).toBe(false)
        await service.fail(job.id, job.lease!, "flat", true)

        expect(await service.retry(job.id)).toBe(true)

        expect(await service.claim()).toEqual(
          expect.objectContaining({
            id: job.id,
            attempts: 1,
            error: null,
            photos: { "red/entera": "a.jpg" },
          }),
        )
      })
    })
  },
})
