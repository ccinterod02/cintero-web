import { moduleIntegrationTestRunner } from "@medusajs/test-utils"
import { SOCIAL_MODULE } from ".."
import SocialModuleService from "../service"
import { SocialBaseline } from "../models/social-baseline"
import { SocialPublication } from "../models/social-publication"
import { SocialToken } from "../models/social-token"

jest.setTimeout(60000)

moduleIntegrationTestRunner<SocialModuleService>({
  moduleName: SOCIAL_MODULE,
  moduleModels: [SocialPublication, SocialBaseline, SocialToken],
  resolve: "./src/modules/social",
  testSuite: ({ service }) => {
    describe("social module", () => {
      const triple = {
        product_id: "prod_1",
        channel: "instagram" as const,
        kind: "post" as const,
      }

      describe("claimPublication", () => {
        it("creates a pending row the first time and null the second time", async () => {
          const first = await service.claimPublication(triple)
          expect(first).toEqual(
            expect.objectContaining({
              ...triple,
              status: "pending",
              container_id: null,
            }),
          )
          expect(await service.claimPublication(triple)).toBeNull()
          const rows = await service.listSocialPublications({
            product_id: "prod_1",
          })
          expect(rows).toHaveLength(1)
        })

        it("claims distinct triples independently", async () => {
          const results = await Promise.all([
            service.claimPublication(triple),
            service.claimPublication({ ...triple, kind: "story" }),
            service.claimPublication({ ...triple, channel: "facebook" }),
            service.claimPublication({ ...triple, product_id: "prod_2" }),
          ])
          expect(results.every((row) => row !== null)).toBe(true)
        })

        it("lets only one of concurrent claims win", async () => {
          const results = await Promise.all(
            Array.from({ length: 5 }, () => service.claimPublication(triple)),
          )
          expect(results.filter((row) => row !== null)).toHaveLength(1)
        })
      })

      describe("state transitions", () => {
        it("persists publishing, published, failed and uncertain", async () => {
          const claimed = (await service.claimPublication(triple))!

          await service.markPublishing(claimed.id, "container_1")
          expect(await service.retrieveSocialPublication(claimed.id)).toEqual(
            expect.objectContaining({
              status: "publishing",
              container_id: "container_1",
            }),
          )

          await service.markPublished(claimed.id, "media_1")
          expect(await service.retrieveSocialPublication(claimed.id)).toEqual(
            expect.objectContaining({
              status: "published",
              container_id: "container_1",
              external_id: "media_1",
            }),
          )

          await service.markFailed(claimed.id, "boom")
          expect(await service.retrieveSocialPublication(claimed.id)).toEqual(
            expect.objectContaining({ status: "failed", error: "boom" }),
          )

          await service.markUncertain(claimed.id, "timeout")
          expect(await service.retrieveSocialPublication(claimed.id)).toEqual(
            expect.objectContaining({ status: "uncertain", error: "timeout" }),
          )
        })
      })

      describe("baseline", () => {
        it("reports no baseline before recording and one after", async () => {
          expect(await service.hasBaseline()).toBe(false)
          await service.recordBaseline(["prod_1"])
          expect(await service.hasBaseline()).toBe(true)
        })

        it("inserts skipped rows for every channel and kind", async () => {
          await service.recordBaseline(["prod_1", "prod_2"])
          const rows = await service.listSocialPublications({})
          expect(rows).toHaveLength(8)
          expect(rows.every((row) => row.status === "skipped")).toBe(true)
          const pairs = rows
            .filter((row) => row.product_id === "prod_1")
            .map((row) => `${row.channel}:${row.kind}`)
            .sort()
          expect(pairs).toEqual([
            "facebook:post",
            "facebook:story",
            "instagram:post",
            "instagram:story",
          ])
        })

        it("is idempotent and keeps existing rows untouched", async () => {
          const claimed = (await service.claimPublication(triple))!
          await service.markPublished(claimed.id, "media_1")
          await service.recordBaseline(["prod_1"])
          await service.recordBaseline(["prod_1"])
          const rows = await service.listSocialPublications({
            product_id: "prod_1",
          })
          expect(rows).toHaveLength(4)
          expect(await service.retrieveSocialPublication(claimed.id)).toEqual(
            expect.objectContaining({ status: "published" }),
          )
          expect(await service.hasBaseline()).toBe(true)
        })

        it("skips claims for baselined products", async () => {
          await service.recordBaseline(["prod_1"])
          expect(await service.claimPublication(triple)).toBeNull()
        })
      })

      describe("markSkipped", () => {
        it("records a claimed row as skipped with its reason", async () => {
          const claimed = (await service.claimPublication(triple))!
          await service.markSkipped(claimed.id, "instagram is not configured")
          expect(await service.retrieveSocialPublication(claimed.id)).toEqual(
            expect.objectContaining({
              status: "skipped",
              error: "instagram is not configured",
            }),
          )
          expect(await service.claimPublication(triple)).toBeNull()
        })
      })

      describe("access tokens", () => {
        const obtainedAt = new Date("2026-12-17T04:00:00.000Z")
        const expiresAt = new Date("2027-02-15T04:00:00.000Z")

        it("returns null before any token is saved", async () => {
          expect(await service.getAccessToken("instagram")).toBeNull()
        })

        it("keeps one row per channel and updates it in place", async () => {
          await service.saveAccessToken({
            channel: "instagram",
            access_token: "IGAA-seed",
            seed_digest: "digest-1",
            obtained_at: obtainedAt,
            expires_at: null,
          })
          await service.saveAccessToken({
            channel: "instagram",
            access_token: "IGAA-refreshed",
            seed_digest: "digest-1",
            obtained_at: obtainedAt,
            expires_at: expiresAt,
          })
          expect(await service.getAccessToken("instagram")).toEqual(
            expect.objectContaining({
              channel: "instagram",
              access_token: "IGAA-refreshed",
              seed_digest: "digest-1",
              obtained_at: obtainedAt,
              expires_at: expiresAt,
            }),
          )
          expect(await service.listSocialTokens({})).toHaveLength(1)
        })
      })
    })
  },
})
