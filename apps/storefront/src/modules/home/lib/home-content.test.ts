import { describe, expect, it } from "vitest"
import type { HttpTypes } from "@medusajs/types"
import { toCategoryTiles, toHeroImage, toProductCards } from "./home-content"

describe("toCategoryTiles", () => {
  it("gives each tile the photo of its category when it has one", () => {
    const tiles = toCategoryTiles({
      countryCode: "es",
      actionLabel: "Ver piezas",
      categories: [
        {
          name: "Navidad",
          handle: "navidad",
          image: { src: "https://api.test/estrella.jpg", alt: "Estrella" },
        },
        { name: "Hogar", handle: "hogar" },
      ],
    })

    expect(tiles[0].image).toEqual({
      src: "https://api.test/estrella.jpg",
      alt: "Estrella",
    })
    expect(tiles[1].image).toBeUndefined()
    expect(tiles[1].tone).toBe("rose")
  })

  it("builds localized tiles and cycles the tones", () => {
    const tiles = toCategoryTiles({
      countryCode: "es",
      actionLabel: "Ver piezas",
      categories: [
        { name: "Figuras", handle: "figuras" },
        { name: "Bustos", handle: "bustos" },
        { name: "Macetas", handle: "macetas" },
        { name: "Lámparas", handle: "lamparas" },
        { name: "Extras", handle: "extras" },
      ],
    })

    expect(tiles.map((tile) => tile.tone)).toEqual([
      "sand",
      "rose",
      "sand",
      "ink",
      "sand",
    ])
    expect(tiles[0]).toEqual({
      title: "Figuras",
      href: "/es/categories/figuras",
      actionLabel: "Ver piezas",
      tone: "sand",
    })
  })
})

const product = {
  id: "prod_1",
  title: "Dragón",
  handle: "dragon",
  thumbnail: "http://localhost:9000/dragon.png",
  categories: [{ name: "Figuras" }],
  variants: [
    {
      calculated_price: {
        calculated_amount: 30,
        original_amount: 30,
        currency_code: "eur",
        calculated_price: { price_list_type: "default" },
      },
    },
    {
      calculated_price: {
        calculated_amount: 24,
        original_amount: 24,
        currency_code: "eur",
        calculated_price: { price_list_type: "default" },
      },
    },
  ],
} as never

describe("toProductCards", () => {
  it("maps a product to a card with its cheapest price", () => {
    const [card] = toProductCards({
      countryCode: "es",
      locale: "es",
      products: [product],
    })

    expect(card).toEqual({
      title: "Dragón",
      href: "/es/products/dragon",
      categoryLabel: "Figuras",
      image: { src: "http://localhost:9000/dragon.png", alt: "Dragón" },
      price: { amount: 24, currencyCode: "eur", locale: "es" },
    })
  })

  it("leaves out image, category and price a product does not have", () => {
    const [card] = toProductCards({
      countryCode: "es",
      locale: "es",
      products: [{ id: "prod_2", title: "Vacío", handle: "vacio" } as never],
    })

    expect(card).toEqual({
      title: "Vacío",
      href: "/es/products/vacio",
      categoryLabel: undefined,
      image: undefined,
      price: undefined,
    })
  })
})

describe("toHeroImage", () => {
  const product = (title: string, thumbnail: string | null) =>
    ({ title, thumbnail }) as HttpTypes.StoreProduct

  it("features the newest product that has a photo", () => {
    expect(
      toHeroImage([
        product("Sin foto", null),
        product("Estrella", "https://api.test/static/estrella.jpg"),
        product("Belén", "https://api.test/static/belen.jpg"),
      ]),
    ).toEqual({ src: "https://api.test/static/estrella.jpg", alt: "Estrella" })
  })

  it("leaves the hero without a photo when no product has one", () => {
    expect(toHeroImage([product("Sin foto", null)])).toBeUndefined()
  })
})
