import { createHash } from "node:crypto"
import {
  refreshInstagramToken,
  resolveInstagramToken,
  type SocialTokenRecord,
  type SocialTokenStore,
} from "../instagram-token"

const SEED = "IGAA-seed-token"
const DAY_MS = 24 * 60 * 60 * 1000
const NOW = new Date("2026-12-17T04:00:00.000Z")
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex")

const buildStore = (stored: SocialTokenRecord | null) => {
  let current = stored
  const store: SocialTokenStore & { saved: SocialTokenRecord[] } = {
    saved: [],
    getAccessToken: jest.fn(async () => current),
    saveAccessToken: jest.fn(async (input) => {
      current = input
      store.saved.push(input)
    }),
  }
  return store
}

const record = (overrides: Partial<SocialTokenRecord> = {}) => ({
  channel: "instagram" as const,
  access_token: "IGAA-stored-token",
  seed_digest: digest(SEED),
  obtained_at: new Date(NOW.getTime() - 8 * DAY_MS),
  expires_at: null,
  ...overrides,
})

const buildFetch = (
  refreshReply: { status?: number; body?: unknown } | Error,
) =>
  jest.fn(async (url: string, _init: any) => {
    if (url.startsWith("https://api.telegram.org/")) {
      return { ok: true, status: 200, json: async () => ({}) }
    }
    if (refreshReply instanceof Error) throw refreshReply
    const status = refreshReply.status ?? 200
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => refreshReply.body ?? {},
    }
  })

const telegram = { token: "tg-token", chatId: "42" }

const telegramTexts = (fetchImpl: jest.Mock) =>
  fetchImpl.mock.calls
    .filter(([url]) => url.startsWith("https://api.telegram.org/"))
    .map(([, init]) => JSON.parse(init.body).text as string)

describe("instagram token", () => {
  describe("resolveInstagramToken", () => {
    it("uses the env token while nothing is stored", async () => {
      expect(await resolveInstagramToken(buildStore(null), SEED)).toBe(SEED)
    })

    it("uses the stored token when it comes from the same env token", async () => {
      expect(await resolveInstagramToken(buildStore(record()), SEED)).toBe(
        "IGAA-stored-token",
      )
    })

    it("uses a replaced env token over the stored one", async () => {
      const store = buildStore(record({ seed_digest: digest("IGAA-old") }))
      expect(await resolveInstagramToken(store, SEED)).toBe(SEED)
    })
  })

  describe("refreshInstagramToken", () => {
    const logger = () => ({ info: jest.fn(), error: jest.fn() })

    it("records a new env token without refreshing it", async () => {
      const store = buildStore(record({ seed_digest: digest("IGAA-old") }))
      const fetchImpl = buildFetch(new Error("must not be called"))
      const result = await refreshInstagramToken({
        store,
        seed: SEED,
        fetchImpl,
        logger: logger(),
        now: NOW,
        telegram,
      })
      expect(result).toBe("recorded")
      expect(fetchImpl).not.toHaveBeenCalled()
      expect(store.saved).toEqual([
        {
          channel: "instagram",
          access_token: SEED,
          seed_digest: digest(SEED),
          obtained_at: NOW,
          expires_at: null,
        },
      ])
    })

    it("leaves a token younger than seven days alone", async () => {
      const store = buildStore(
        record({ obtained_at: new Date(NOW.getTime() - 6 * DAY_MS) }),
      )
      const fetchImpl = buildFetch(new Error("must not be called"))
      const result = await refreshInstagramToken({
        store,
        seed: SEED,
        fetchImpl,
        logger: logger(),
        now: NOW,
        telegram,
      })
      expect(result).toBe("fresh")
      expect(fetchImpl).not.toHaveBeenCalled()
      expect(store.saved).toEqual([])
    })

    it("refreshes a token exactly seven days old", async () => {
      const store = buildStore(
        record({ obtained_at: new Date(NOW.getTime() - 7 * DAY_MS) }),
      )
      const fetchImpl = buildFetch({
        body: { access_token: "IGAA-refreshed-token", expires_in: 5184000 },
      })
      const result = await refreshInstagramToken({
        store,
        seed: SEED,
        fetchImpl,
        logger: logger(),
        now: NOW,
      })
      expect(result).toBe("refreshed")
      expect(store.saved).toHaveLength(1)
    })

    it("refreshes the stored token and saves the new one with its expiry", async () => {
      const store = buildStore(record())
      const fetchImpl = buildFetch({
        body: {
          access_token: "IGAA-refreshed-token",
          token_type: "bearer",
          expires_in: 5184000,
        },
      })
      const log = logger()
      const result = await refreshInstagramToken({
        store,
        seed: SEED,
        fetchImpl,
        logger: log,
        now: NOW,
        telegram,
      })
      expect(result).toBe("refreshed")
      expect(fetchImpl).toHaveBeenCalledTimes(1)
      expect(fetchImpl.mock.calls[0][0]).toContain(
        "access_token=IGAA-stored-token",
      )
      expect(store.saved).toEqual([
        {
          channel: "instagram",
          access_token: "IGAA-refreshed-token",
          seed_digest: digest(SEED),
          obtained_at: NOW,
          expires_at: new Date(NOW.getTime() + 5184000 * 1000),
        },
      ])
      expect(JSON.stringify(log.info.mock.calls)).not.toContain(
        "IGAA-refreshed-token",
      )
    })

    it("alerts once on Telegram when the refresh fails and keeps the stored token", async () => {
      const store = buildStore(record())
      const fetchImpl = buildFetch({
        status: 400,
        body: {
          error: {
            message: "Session has expired IGAA-stored-token",
            code: 190,
            type: "OAuthException",
          },
        },
      })
      const log = logger()
      const result = await refreshInstagramToken({
        store,
        seed: SEED,
        fetchImpl,
        logger: log,
        now: NOW,
        telegram,
      })
      expect(result).toBe("failed")
      expect(store.saved).toEqual([])
      expect(log.error).toHaveBeenCalledTimes(1)
      const texts = telegramTexts(fetchImpl)
      expect(texts).toHaveLength(1)
      expect(texts[0]).toContain("Instagram token refresh failed")
      expect(texts[0]).toContain("Session has expired")
      expect(texts[0]).toContain("INSTAGRAM_ACCESS_TOKEN")
      expect(texts[0]).not.toContain("IGAA-stored-token")
      expect(JSON.stringify(log.error.mock.calls)).not.toContain(
        "IGAA-stored-token",
      )
    })

    it("logs the failure without Telegram when Telegram is not configured", async () => {
      const store = buildStore(record())
      const fetchImpl = buildFetch(new Error("offline"))
      const log = logger()
      const result = await refreshInstagramToken({
        store,
        seed: SEED,
        fetchImpl,
        logger: log,
        now: NOW,
      })
      expect(result).toBe("failed")
      expect(log.error).toHaveBeenCalledTimes(1)
      expect(telegramTexts(fetchImpl)).toEqual([])
    })
  })
})
