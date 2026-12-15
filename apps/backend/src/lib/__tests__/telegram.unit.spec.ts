import { sendTelegramMessage } from "../telegram"

describe("sendTelegramMessage", () => {
  it("posts the message to the bot api without link preview", async () => {
    const fetchImpl = jest.fn().mockResolvedValue({ ok: true, status: 200 })
    await sendTelegramMessage(fetchImpl, {
      token: "123:abc",
      chatId: "999",
      text: "hola",
    })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    const [url, init] = fetchImpl.mock.calls[0]
    expect(url).toBe("https://api.telegram.org/bot123:abc/sendMessage")
    expect(init.method).toBe("POST")
    expect(init.headers).toEqual({ "content-type": "application/json" })
    expect(JSON.parse(init.body)).toEqual({
      chat_id: "999",
      text: "hola",
      disable_web_page_preview: true,
    })
  })

  it("throws on a non-2xx response", async () => {
    const fetchImpl = jest.fn().mockResolvedValue({ ok: false, status: 401 })
    await expect(
      sendTelegramMessage(fetchImpl, { token: "t", chatId: "c", text: "x" }),
    ).rejects.toThrow("401")
  })
})
