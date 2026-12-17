import { Context } from "@medusajs/framework/types"
import {
  InjectTransactionManager,
  MedusaContext,
  MedusaError,
  MedusaService,
  generateEntityId,
} from "@medusajs/framework/utils"
import type { EntityManager } from "@medusajs/framework/mikro-orm/postgresql"
import { SocialBaseline } from "./models/social-baseline"
import { SocialPublication } from "./models/social-publication"
import { SocialToken } from "./models/social-token"

export const SOCIAL_CHANNELS = ["instagram", "facebook"] as const
export const SOCIAL_KINDS = ["post", "story"] as const

export type SocialChannel = (typeof SOCIAL_CHANNELS)[number]
export type SocialKind = (typeof SOCIAL_KINDS)[number]
export type SocialTokenChannel = "instagram"

export type SocialAccessToken = {
  channel: SocialTokenChannel
  access_token: string
  seed_digest: string
  obtained_at: Date
  expires_at: Date | null
}

export type SocialPublicationRecord = {
  id: string
  product_id: string
  channel: SocialChannel
  kind: SocialKind
  status:
    "pending" | "publishing" | "published" | "failed" | "uncertain" | "skipped"
  container_id: string | null
  external_id: string | null
  error: string | null
}

const isDuplicate = (error: unknown): boolean =>
  MedusaError.isMedusaError(error) &&
  error.type === MedusaError.Types.INVALID_DATA &&
  error.message.endsWith("already exists.")

class SocialModuleService extends MedusaService({
  SocialPublication,
  SocialBaseline,
  SocialToken,
}) {
  async claimPublication(input: {
    product_id: string
    channel: SocialChannel
    kind: SocialKind
  }): Promise<SocialPublicationRecord | null> {
    try {
      return (await this.createSocialPublications({
        ...input,
        status: "pending",
      })) as unknown as SocialPublicationRecord
    } catch (error) {
      if (isDuplicate(error)) {
        return null
      }
      throw error
    }
  }

  async markPublishing(id: string, containerId: string) {
    return this.updateSocialPublications({
      id,
      status: "publishing",
      container_id: containerId,
    })
  }

  async markPublished(id: string, externalId: string) {
    return this.updateSocialPublications({
      id,
      status: "published",
      external_id: externalId,
    })
  }

  async markFailed(id: string, error: string) {
    return this.updateSocialPublications({ id, status: "failed", error })
  }

  async markUncertain(id: string, error: string) {
    return this.updateSocialPublications({ id, status: "uncertain", error })
  }

  async markSkipped(id: string, error: string) {
    return this.updateSocialPublications({ id, status: "skipped", error })
  }

  async getAccessToken(
    channel: SocialTokenChannel,
  ): Promise<SocialAccessToken | null> {
    const [token] = await this.listSocialTokens({ channel }, { take: 1 })
    return (token as unknown as SocialAccessToken | undefined) ?? null
  }

  async saveAccessToken(input: SocialAccessToken): Promise<void> {
    const [existing] = await this.listSocialTokens(
      { channel: input.channel },
      { take: 1 },
    )
    if (existing) {
      await this.updateSocialTokens({ id: existing.id, ...input })
    } else {
      await this.createSocialTokens(input)
    }
  }

  async hasBaseline(): Promise<boolean> {
    const [, count] = await this.listAndCountSocialBaselines({}, { take: 1 })
    return count > 0
  }

  async recordBaseline(productIds: string[]): Promise<void> {
    const uniqueIds = [...new Set(productIds)]
    await this.recordBaselineAtomically(uniqueIds)
  }

  @InjectTransactionManager()
  protected async recordBaselineAtomically(
    productIds: string[],
    @MedusaContext() context: Context<EntityManager> = {},
  ): Promise<void> {
    const manager = context.transactionManager!
    if (productIds.length > 0) {
      const rows = productIds.flatMap((productId) =>
        SOCIAL_CHANNELS.flatMap((channel) =>
          SOCIAL_KINDS.map((kind) => ({
            id: generateEntityId(undefined, "socpub"),
            product_id: productId,
            channel,
            kind,
            status: "skipped",
          })),
        ),
      )
      await manager
        .getKnex()("social_publication")
        .insert(rows)
        .onConflict()
        .ignore()
    }
    await manager
      .getKnex()("social_baseline")
      .insert({
        id: generateEntityId(undefined, "socbase"),
      })
  }
}

export default SocialModuleService
