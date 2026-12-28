import { formatGlitchtipAlert } from "../glitchtip-alert"

describe("glitchtip alert", () => {
  it("lists every problem with its place and link", () => {
    expect(
      formatGlitchtipAlert({
        text: "GlitchTip Alert (2 issues)",
        attachments: [
          {
            title: "TypeError: x is undefined",
            title_link: "https://errors.example.com/1",
            text: "GET /es/cart",
          },
          { title: "Tienda", text: "The monitored site is down" },
        ],
      }),
    ).toBe(
      [
        "GlitchTip Alert (2 issues)",
        "",
        "TypeError: x is undefined",
        "GET /es/cart",
        "https://errors.example.com/1",
        "",
        "Tienda",
        "The monitored site is down",
      ].join("\n"),
    )
  })

  it("stays within the size Telegram accepts", () => {
    expect(
      formatGlitchtipAlert({
        text: "a",
        attachments: [{ title: "b".repeat(9000) }],
      }).length,
    ).toBeLessThanOrEqual(4096)
  })

  it.each([undefined, null, "text", { attachments: "no" }])(
    "still says something when the body is %p",
    (body) => {
      expect(formatGlitchtipAlert(body)).toBe("GlitchTip")
    },
  )
})
