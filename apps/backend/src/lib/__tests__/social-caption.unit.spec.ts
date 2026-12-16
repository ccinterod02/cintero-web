import {
  INSTAGRAM_CAPTION_LIMIT,
  buildFacebookMessage,
  buildInstagramCaption,
} from "../social-caption"

const product = {
  title: "Dragon figure",
  description: "Printed in PLA, 12 cm tall.",
  handle: "dragon-figure",
}

const storefrontUrl = "https://3d.cintero.dev/"

describe("social captions", () => {
  it("builds the Instagram caption from title and description", () => {
    expect(buildInstagramCaption(product, storefrontUrl)).toBe(
      [
        "Dragon figure",
        "",
        "Printed in PLA, 12 cm tall.",
        "",
        "Disponible en 3d.cintero.dev, enlace en la bio.",
      ].join("\n"),
    )
  })

  it("builds the Facebook message with the product link", () => {
    expect(buildFacebookMessage(product, storefrontUrl)).toBe(
      [
        "Dragon figure",
        "",
        "Printed in PLA, 12 cm tall.",
        "",
        "https://3d.cintero.dev/es/products/dragon-figure",
      ].join("\n"),
    )
  })

  it("leaves out a missing or blank description", () => {
    expect(
      buildInstagramCaption({ ...product, description: null }, storefrontUrl),
    ).toBe("Dragon figure\n\nDisponible en 3d.cintero.dev, enlace en la bio.")
    expect(
      buildFacebookMessage({ ...product, description: "  \n " }, storefrontUrl),
    ).toBe("Dragon figure\n\nhttps://3d.cintero.dev/es/products/dragon-figure")
  })

  it("trims surrounding whitespace from title and description", () => {
    expect(
      buildFacebookMessage(
        { ...product, title: "  Dragon figure ", description: "\n Tall. \n" },
        "https://3d.cintero.dev",
      ),
    ).toBe(
      "Dragon figure\n\nTall.\n\nhttps://3d.cintero.dev/es/products/dragon-figure",
    )
  })

  it("shortens a long description so the Instagram caption fits the limit", () => {
    const caption = buildInstagramCaption(
      { ...product, description: "a".repeat(5000) },
      storefrontUrl,
    )
    expect(caption.length).toBe(INSTAGRAM_CAPTION_LIMIT)
    expect(caption.startsWith("Dragon figure\n\naaa")).toBe(true)
    expect(caption).toContain("a…\n\nDisponible en 3d.cintero.dev")
  })

  it("never mentions a price", () => {
    const priced = { ...product, price: 1999 } as typeof product
    expect(buildInstagramCaption(priced, storefrontUrl)).not.toMatch(
      /€|19,99|1999/,
    )
    expect(buildFacebookMessage(priced, storefrontUrl)).not.toMatch(
      /€|19,99|1999/,
    )
  })
})
