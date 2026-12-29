import { POST } from "../hooks/errors/[secret]/route"

const SECRET = "s".repeat(32)

const logger = { error: jest.fn() }

const call = async (secret: string) => {
  const res = { sendStatus: jest.fn() }
  await POST(
    {
      params: { secret },
      body: { text: "GlitchTip Alert" },
      scope: { resolve: () => logger },
    } as never,
    res as never,
  )
  return res.sendStatus.mock.calls[0][0]
}

describe("errors hook", () => {
  const env = process.env
  let fetchSpy: jest.SpyInstance

  beforeEach(() => {
    process.env = {
      ...env,
      GLITCHTIP_WEBHOOK_SECRET: SECRET,
      TELEGRAM_BOT_TOKEN: "123:abc",
      TELEGRAM_CHAT_ID: "999",
    }
    fetchSpy = jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue({ ok: true, status: 200 } as Response)
  })

  afterEach(() => {
    process.env = env
    fetchSpy.mockRestore()
  })

  it("passes the alert on to Telegram", async () => {
    expect(await call(SECRET)).toBe(204)
    expect(JSON.parse(fetchSpy.mock.calls[0][1].body)).toMatchObject({
      chat_id: "999",
      text: "GlitchTip Alert",
    })
  })

  it.each(["wrong", "x".repeat(32)])(
    "refuses the secret %s",
    async (secret) => {
      expect(await call(secret)).toBe(404)
      expect(fetchSpy).not.toHaveBeenCalled()
    },
  )

  it.each([
    "GLITCHTIP_WEBHOOK_SECRET",
    "TELEGRAM_BOT_TOKEN",
    "TELEGRAM_CHAT_ID",
  ])("is off without %s", async (name) => {
    process.env[name] = ""
    expect(await call(name === "GLITCHTIP_WEBHOOK_SECRET" ? "" : SECRET)).toBe(
      404,
    )
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it("is off while the secret is still the example one", async () => {
    process.env.GLITCHTIP_WEBHOOK_SECRET = "change-me"
    expect(await call("change-me")).toBe(404)
  })

  it("tells GlitchTip when Telegram fails", async () => {
    fetchSpy.mockResolvedValue({ ok: false, status: 500 } as Response)
    expect(await call(SECRET)).toBe(502)
    expect(logger.error).toHaveBeenCalledWith(
      expect.stringContaining("Telegram"),
    )
  })
})
