import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs"
import { mkdir, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"

jest.setTimeout(120 * 1000)

const SECRET = "s".repeat(40)
const folder = mkdtempSync(join(tmpdir(), "product-models-"))
process.env.RENDER_SECRET = SECRET
process.env.PRODUCT_MODELS_DIR = folder

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(50)])
const GLB = Buffer.concat([Buffer.from("glTF"), Buffer.alloc(50)])
const STL = Buffer.from("solid piece")
const size = { width: 10, depth: 20, height: 30 }

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    describe("render jobs", () => {
      const send = (
        method: string,
        path: string,
        data?: unknown,
        headers: Record<string, string> = {},
      ) =>
        api.request({
          method,
          url: `/render/jobs/${path}`,
          data,
          headers: { authorization: `Bearer ${SECRET}`, ...headers },
          validateStatus: () => true,
          responseType: method === "GET" ? "arraybuffer" : "json",
          maxBodyLength: Infinity,
        })

      const jobs = () => getContainer().resolve("productModel") as any

      const start = async () => {
        const { id } = await jobs().enqueue({
          product_id: "prod_1",
          parts: [{ id: "body", material: "body", file: "part-0.stl" }],
          combinations: [
            { id: "red", materials: { body: { hex: "FF0000", roughness: 1 } } },
          ],
          views: {},
        })
        await mkdir(join(folder, id), { recursive: true })
        await writeFile(join(folder, id, "part-0.stl"), STL)
        const { data } = await send("POST", "claim")
        const lease = { "x-render-lease": data.lease }
        const put = (path: string, content: Buffer, type = "image/jpeg") =>
          send("PUT", `${id}/${path}`, content, {
            ...lease,
            "content-type": type,
          })
        const post = (action: string, body?: unknown) =>
          send("POST", `${id}/${action}`, body, lease)
        const putPhotos = async () => {
          const answers = []
          for (const view of ["entera", "frente", "detalle"]) {
            answers.push(await put(`photos/red/${view}`, JPEG))
          }
          return answers
        }
        return { id, lease, job: data, put, post, putPhotos }
      }

      afterAll(() => rmSync(folder, { recursive: true, force: true }))

      it("answers nobody without the secret", async () => {
        const claimWith = (authorization: string) =>
          send("POST", "claim", undefined, { authorization })
        const anonymous = await claimWith("")
        const wrong = await claimWith(`Bearer ${SECRET}x`)
        delete process.env.RENDER_SECRET
        const unset = await claimWith("Bearer undefined")
        process.env.RENDER_SECRET = "short"
        const weak = await claimWith("Bearer short")
        process.env.RENDER_SECRET = SECRET

        expect(
          [anonymous, wrong, unset, weak].map(({ status }) => status),
        ).toEqual([401, 401, 401, 401])
      })

      it("says when there is nothing to do", async () => {
        expect((await send("POST", "claim")).status).toBe(204)
      })

      it("hands out a job without telling where the files are", async () => {
        const { id, job } = await start()

        expect(job).toEqual({
          id,
          lease: expect.any(String),
          parts: [{ id: "body", material: "body" }],
          combinations: [
            { id: "red", materials: { body: { hex: "FF0000", roughness: 1 } } },
          ],
          views: {},
          done: [],
          model: true,
          model_done: false,
        })
      })

      it("serves the originals only to the worker that holds the job", async () => {
        const { id, lease } = await start()

        const part = await send("GET", `${id}/parts/body`, undefined, lease)
        const other = await send("GET", `${id}/parts/other`, undefined, lease)
        const noLease = await send("GET", `${id}/parts/body`)
        const fromStatic = await api.get(`/static/${id}/part-0.stl`, {
          validateStatus: () => true,
        })

        expect(part.status).toBe(200)
        expect(Buffer.from(part.data)).toEqual(STL)
        expect(other.status).toBe(404)
        expect(noLease.status).toBe(409)
        expect(fromStatic.status).toBe(404)
      })

      it("takes a whole job from start to end", async () => {
        const { id, job, put, post, putPhotos } = await start()

        const statuses = [
          await post("heartbeat"),
          await put("model", GLB, "model/gltf-binary"),
          ...(await putPhotos()),
          await post("complete", { size }),
        ].map(({ status }) => status)

        expect(statuses).toEqual(Array(6).fill(204))
        const saved = await jobs().retrieveProductModel(id)
        expect(saved).toEqual(
          expect.objectContaining({ status: "ready", size, lease: job.lease }),
        )
        expect(
          readFileSync(join(folder, id, saved.photos["red/entera"])),
        ).toEqual(JPEG)
        expect(readFileSync(join(folder, id, saved.model_file))).toEqual(GLB)
        expect(readdirSync(join(folder, id))).toHaveLength(5)
      })

      it("tells the next worker what is already done", async () => {
        const { id, put } = await start()
        await put("photos/red/entera", JPEG)
        await put("model", GLB, "model/gltf-binary")
        await jobs().updateProductModels({
          id,
          lease_expires_at: new Date(Date.now() - 1000),
        })

        const { data } = await send("POST", "claim")

        expect(data).toEqual(
          expect.objectContaining({ done: ["red/entera"], model_done: true }),
        )
      })

      it("closes a job abandoned too many times when a worker asks", async () => {
        const { id } = await start()
        await jobs().updateProductModels({
          id,
          attempts: 5,
          lease_expires_at: new Date(Date.now() - 1000),
        })

        expect((await send("POST", "claim")).status).toBe(204)

        expect((await jobs().retrieveProductModel(id)).status).toBe("failed")
        expect(await jobs().retry(id)).toBe(true)
      })

      it("never deletes a photo whose record may have been saved", async () => {
        const { id, put } = await start()
        const service = jobs()
        const record = service.recordPhoto.bind(service)
        const spy = jest
          .spyOn(service, "recordPhoto")
          .mockImplementationOnce(async (...values: unknown[]) => {
            await record(...values)
            throw new Error("connection lost")
          })

        const { status } = await put("photos/red/entera", JPEG)
        spy.mockRestore()

        const { photos } = await jobs().retrieveProductModel(id)
        expect(status).toBe(500)
        expect(readFileSync(join(folder, id, photos["red/entera"]))).toEqual(
          JPEG,
        )
      })

      it("keeps only the files in use when the job ends", async () => {
        const { id, put, post, putPhotos } = await start()
        await writeFile(join(folder, id, "photo-leftover.jpg"), JPEG)
        await putPhotos()
        await put("photos/red/entera", JPEG)
        await put("model", GLB, "model/gltf-binary")

        await post("complete", { size })

        const { photos, model_file } = await jobs().retrieveProductModel(id)
        expect(readdirSync(join(folder, id)).sort()).toEqual(
          ["part-0.stl", ...Object.values<string>(photos), model_file].sort(),
        )
      })

      it("refuses files that are not what they claim or nobody asked for", async () => {
        const { id, put } = await start()
        const huge = Buffer.concat([JPEG, Buffer.alloc(21 * 1024 * 1024)])

        const statuses = [
          await put("photos/red/entera", GLB),
          await put("photos/red/entera", Buffer.alloc(0)),
          await put("model", JPEG, "model/gltf-binary"),
          await put("photos/green/entera", JPEG),
          await put("photos/..%2F..%2Fx/entera", JPEG),
          await put("photos/red/entera", huge),
        ].map(({ status }) => status)

        expect(statuses).toEqual([400, 400, 400, 400, 400, 413])
        expect(readdirSync(join(folder, id))).toEqual(["part-0.stl"])
      })

      it("stops a worker that lost its job", async () => {
        const { id } = await start()
        const stale = { "x-render-lease": "stale" }

        const answers = await Promise.all([
          send("POST", `${id}/heartbeat`, undefined, stale),
          send("POST", `${id}/complete`, { size }, stale),
          send("POST", `${id}/fail`, { error: "x", permanent: true }, stale),
          send("PUT", `${id}/model`, GLB, {
            ...stale,
            "content-type": "model/gltf-binary",
          }),
          send("PUT", `${id}/photos/red/entera`, JPEG, {
            ...stale,
            "content-type": "image/jpeg",
          }),
          send("POST", "unknown/heartbeat", undefined, stale),
        ])

        expect(answers.map(({ status }) => status)).toEqual(Array(6).fill(409))
        expect(readdirSync(join(folder, id))).toEqual(["part-0.stl"])
      })

      it("keeps the reason of a failure", async () => {
        const { id, post } = await start()

        const badFailure = await post("fail", { error: 3 })
        const badSize = await post("complete", { size: { width: -1 } })
        const { status } = await post("fail", {
          error: "The piece is flat",
          permanent: true,
        })

        expect([badFailure.status, badSize.status]).toEqual([400, 400])
        expect(status).toBe(204)
        expect(await jobs().retrieveProductModel(id)).toEqual(
          expect.objectContaining({
            status: "failed",
            error: "The piece is flat",
          }),
        )
      })
    })
  },
})
