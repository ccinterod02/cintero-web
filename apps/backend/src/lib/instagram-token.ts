import { createHash } from "node:crypto"
import { instagramRefreshAccessToken, type GraphFetchImpl } from "./meta-graph"
import { sendTelegramMessage, type FetchImpl } from "./telegram"
import type { SocialAccessToken } from "../modules/social/service"

export const INSTAGRAM_TOKEN_REFRESH_AGE_MS = 7 * 24 * 60 * 60 * 1000

export type SocialTokenRecord = SocialAccessToken

export type SocialTokenStore = {
  getAccessToken: (channel: "instagram") => Promise<SocialTokenRecord | null>
  saveAccessToken: (input: SocialTokenRecord) => Promise<unknown>
}

export type InstagramTokenRefreshInput = {
  store: SocialTokenStore
  seed: string
  fetchImpl: GraphFetchImpl & FetchImpl
  logger: { info: (message: string) => void; error: (message: string) => void }
  now: Date
  telegram?: { token: string; chatId: string }
}

export type InstagramTokenRefreshResult =
  "recorded" | "fresh" | "refreshed" | "failed"

const digest = (token: string): string =>
  createHash("sha256").update(token).digest("hex")

const describeError = (error: unknown): string =>
  error instanceof Error ? error.message : String(error)

export const resolveInstagramToken = async (
  store: SocialTokenStore,
  seed: string,
): Promise<string> => {
  const stored = await store.getAccessToken("instagram")
  return stored && stored.seed_digest === digest(seed)
    ? stored.access_token
    : seed
}

export const refreshInstagramToken = async ({
  store,
  seed,
  fetchImpl,
  logger,
  now,
  telegram,
}: InstagramTokenRefreshInput): Promise<InstagramTokenRefreshResult> => {
  const seedDigest = digest(seed)
  try {
    const stored = await store.getAccessToken("instagram")
    if (!stored || stored.seed_digest !== seedDigest) {
      await store.saveAccessToken({
        channel: "instagram",
        access_token: seed,
        seed_digest: seedDigest,
        obtained_at: now,
        expires_at: null,
      })
      logger.info("Instagram token recorded from INSTAGRAM_ACCESS_TOKEN")
      return "recorded"
    }
    const age = now.getTime() - new Date(stored.obtained_at).getTime()
    if (age < INSTAGRAM_TOKEN_REFRESH_AGE_MS) return "fresh"

    const refreshed = await instagramRefreshAccessToken({
      fetchImpl,
      accessToken: stored.access_token,
    })
    const expiresAt = new Date(
      now.getTime() + refreshed.expiresInSeconds * 1000,
    )
    await store.saveAccessToken({
      channel: "instagram",
      access_token: refreshed.accessToken,
      seed_digest: seedDigest,
      obtained_at: now,
      expires_at: expiresAt,
    })
    logger.info(
      `Instagram token refreshed, expires at ${expiresAt.toISOString()}`,
    )
    return "refreshed"
  } catch (error) {
    const message = describeError(error)
    logger.error(`Instagram token refresh failed: ${message}`)
    if (telegram) {
      try {
        await sendTelegramMessage(fetchImpl, {
          ...telegram,
          text: `Instagram token refresh failed\nError: ${message}\nGenerate a new token in the Meta App Dashboard and set INSTAGRAM_ACCESS_TOKEN.`,
        })
      } catch (alertError) {
        logger.error(
          `Instagram token refresh alert failed: ${describeError(alertError)}`,
        )
      }
    }
    return "failed"
  }
}
