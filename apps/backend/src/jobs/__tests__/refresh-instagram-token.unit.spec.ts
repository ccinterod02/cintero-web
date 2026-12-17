import refreshInstagramTokenJob, { config } from "../refresh-instagram-token"
import { refreshInstagramToken } from "../../lib/instagram-token"

jest.mock("../../lib/instagram-token", () => ({
  refreshInstagramToken: jest.fn(),
}))

const buildContainer = () => {
  const logger = { info: jest.fn(), warn: jest.fn(), error: jest.fn() }
  const social = { getAccessToken: jest.fn(), saveAccessToken: jest.fn() }
  const container = {
    resolve: (key: string) => (key === "logger" ? logger : social),
  }
  return { container: container as any, logger, social }
}

describe("refresh instagram token job", () => {
  const env = process.env
  const mocked = refreshInstagramToken as jest.Mock

  beforeEach(() => {
    mocked.mockReset()
    process.env = { ...env }
    delete process.env.INSTAGRAM_ACCESS_TOKEN
    delete process.env.TELEGRAM_BOT_TOKEN
    delete process.env.TELEGRAM_CHAT_ID
  })

  afterAll(() => {
    process.env = env
  })

  it("runs daily", () => {
    expect(config).toEqual({
      name: "refresh-instagram-token",
      schedule: "0 4 * * *",
    })
  })

  it("does nothing without an Instagram token", async () => {
    const { container } = buildContainer()
    await refreshInstagramTokenJob(container)
    expect(mocked).not.toHaveBeenCalled()
  })

  it("refreshes through the social module with Telegram when configured", async () => {
    process.env.INSTAGRAM_ACCESS_TOKEN = "IGAA-seed"
    process.env.TELEGRAM_BOT_TOKEN = "tg"
    process.env.TELEGRAM_CHAT_ID = "42"
    const { container, logger, social } = buildContainer()
    await refreshInstagramTokenJob(container)
    expect(mocked).toHaveBeenCalledTimes(1)
    expect(mocked.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        store: social,
        seed: "IGAA-seed",
        logger,
        telegram: { token: "tg", chatId: "42" },
      }),
    )
    expect(mocked.mock.calls[0][0].now).toBeInstanceOf(Date)
  })

  it("logs an unexpected error instead of throwing", async () => {
    process.env.INSTAGRAM_ACCESS_TOKEN = "IGAA-seed"
    mocked.mockRejectedValue(new Error("database down"))
    const { container, logger } = buildContainer()
    await expect(refreshInstagramTokenJob(container)).resolves.toBeUndefined()
    expect(logger.error).toHaveBeenCalledWith(
      "Instagram token refresh failed: database down",
    )
  })
})
