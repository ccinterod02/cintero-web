import { describe, expect, it } from "vitest"
import {
  defaultSelection,
  findVariant,
  getPurchaseState,
  selectPrice,
  toDetailRows,
  toGalleryImages,
  toOptionGroups,
} from "./product-view"

const price = (amount: number) => ({
  calculated_amount: amount,
  original_amount: amount,
  currency_code: "eur",
  calculated_price: { price_list_type: "default" },
})

const variant = (
  id: string,
  options: Record<string, string>,
  overrides: Record<string, unknown> = {},
) => ({
  id,
  manage_inventory: false,
  calculated_price: price(24),
  options: Object.entries(options).map(([option_id, value]) => ({
    id: `${option_id}-${value}`,
    option_id,
    value,
  })),
  ...overrides,
})

const product = {
  id: "prod_1",
  title: "Dragón",
  options: [
    {
      id: "color",
      title: "Color",
      values: [
        { id: "v1", value: "Negro", metadata: { hex: "#13221D" } },
        { id: "v2", value: "Azul", metadata: { hex: "#2A44D4" } },
      ],
    },
    {
      id: "size",
      title: "Size",
      values: [
        { id: "v3", value: "S" },
        { id: "v4", value: "M" },
      ],
    },
  ],
  variants: [
    variant(
      "var_1",
      { color: "Negro", size: "S" },
      { manage_inventory: true, inventory_quantity: 0 },
    ),
    variant(
      "var_2",
      { color: "Negro", size: "M" },
      { calculated_price: price(30) },
    ),
    variant("var_3", { color: "Azul", size: "S" }),
  ],
  images: [
    { id: "i1", url: "http://localhost:9000/a.png" },
    { id: "i2", url: "http://localhost:9000/b.png" },
  ],
} as never

describe("defaultSelection", () => {
  it("preselects the options of the first variant in stock", () => {
    expect(defaultSelection(product)).toEqual({ color: "Negro", size: "M" })
  })

  it("falls back to the first variant when none is in stock", () => {
    const soldOut = {
      ...(product as object),
      variants: [
        variant(
          "var_1",
          { color: "Negro", size: "S" },
          { manage_inventory: true, inventory_quantity: 0 },
        ),
      ],
    } as never

    expect(defaultSelection(soldOut)).toEqual({ color: "Negro", size: "S" })
  })

  it("is empty when the product has no variants", () => {
    expect(defaultSelection({ id: "p", variants: [] } as never)).toEqual({})
  })
})

describe("findVariant", () => {
  it("finds the variant whose options equal the selection", () => {
    expect(findVariant(product, { color: "Azul", size: "S" })?.id).toBe("var_3")
  })

  it("finds nothing when no variant has that combination", () => {
    expect(findVariant(product, { color: "Azul", size: "M" })).toBeUndefined()
  })

  it("finds nothing for a partial selection", () => {
    expect(findVariant(product, { color: "Azul" })).toBeUndefined()
  })
})

describe("toOptionGroups", () => {
  it("builds a color group when every value carries a hex", () => {
    const [color] = toOptionGroups(product, { color: "Negro", size: "M" })

    expect(color).toEqual({
      id: "color",
      kind: "color",
      label: "Color",
      value: "Negro",
      options: [
        { id: "Negro", name: "Negro", hex: "#13221D" },
        { id: "Azul", name: "Azul", hex: "#2A44D4" },
      ],
    })
  })

  it("builds a chip group for options without a color", () => {
    const [, size] = toOptionGroups(product, { color: "Negro", size: "M" })

    expect(size).toEqual({
      id: "size",
      kind: "chip",
      label: "Size",
      value: "M",
      options: [
        { id: "S", name: "S" },
        { id: "M", name: "M" },
      ],
    })
  })

  it("keeps every color of a piece printed in several", () => {
    const split = {
      ...(product as object),
      options: [
        {
          id: "color",
          title: "Color",
          values: [
            {
              id: "v1",
              value: "Negro",
              metadata: { hex: "#13221D", hexes: ["#13221D", "#2A44D4"] },
            },
            {
              id: "v2",
              value: "Azul",
              metadata: { hex: "#2A44D4", hexes: ["#2A44D4", "url(x)"] },
            },
          ],
        },
      ],
    }

    const [color] = toOptionGroups(split as never, { color: "Negro" })

    expect(color.options).toEqual([
      {
        id: "Negro",
        name: "Negro",
        hex: "#13221D",
        hexes: ["#13221D", "#2A44D4"],
      },
      { id: "Azul", name: "Azul", hex: "#2A44D4" },
    ])
  })

  it("treats an option with an invalid hex as a chip group", () => {
    const odd = {
      ...(product as object),
      options: [
        {
          id: "color",
          title: "Color",
          values: [
            { id: "v1", value: "Negro", metadata: { hex: "negro" } },
            { id: "v2", value: "Azul", metadata: { hex: "#2A44D4" } },
          ],
        },
      ],
    } as never

    expect(toOptionGroups(odd, {})[0].kind).toBe("chip")
  })

  it("skips options that have a single value", () => {
    const single = {
      ...(product as object),
      options: [
        {
          id: "default",
          title: "Default option",
          values: [{ id: "v", value: "Default" }],
        },
      ],
    } as never

    expect(toOptionGroups(single, { default: "Default" })).toEqual([])
  })

  it("lists the values of an option once and in order", () => {
    const repeated = {
      ...(product as object),
      options: [
        {
          id: "size",
          title: "Size",
          values: [
            { id: "v3", value: "S" },
            { id: "v4", value: "M" },
            { id: "v5", value: "S" },
          ],
        },
      ],
    } as never

    expect(toOptionGroups(repeated, {})[0].options.map((o) => o.id)).toEqual([
      "S",
      "M",
    ])
  })
})

describe("selectPrice", () => {
  it("uses the selected variant price", () => {
    expect(selectPrice(product, "var_2")).toEqual({
      amount: 30,
      currencyCode: "eur",
    })
  })

  it("falls back to the cheapest variant without a selected variant", () => {
    expect(selectPrice(product, undefined)).toEqual({
      amount: 24,
      currencyCode: "eur",
    })
  })

  it("is undefined when no variant has a price", () => {
    expect(
      selectPrice({ id: "p", variants: [] } as never, undefined),
    ).toBeUndefined()
  })
})

describe("getPurchaseState", () => {
  it("allows buying a variant in stock", () => {
    expect(
      getPurchaseState(findVariant(product, { color: "Negro", size: "M" })),
    ).toEqual({ canBuy: true })
  })

  it("reports a missing variant as unavailable", () => {
    expect(getPurchaseState(undefined)).toEqual({
      canBuy: false,
      reason: "unavailable",
    })
  })

  it("reports a variant out of stock", () => {
    expect(
      getPurchaseState(findVariant(product, { color: "Negro", size: "S" })),
    ).toEqual({
      canBuy: false,
      reason: "outOfStock",
    })
  })
})

describe("toGalleryImages", () => {
  it("maps product images with a localized thumbnail label", () => {
    expect(
      toGalleryImages(product, {
        title: "Dragón",
        thumbnailLabel: (number) => `Ver foto ${number}`,
      }),
    ).toEqual([
      {
        id: "i1",
        src: "http://localhost:9000/a.png",
        alt: "Dragón",
        thumbnailLabel: "Ver foto 1",
      },
      {
        id: "i2",
        src: "http://localhost:9000/b.png",
        alt: "Dragón",
        thumbnailLabel: "Ver foto 2",
      },
    ])
  })

  it("is empty when the product has no images", () => {
    expect(
      toGalleryImages({ id: "p", images: null } as never, {
        title: "Dragón",
        thumbnailLabel: String,
      }),
    ).toEqual([])
  })

  const image = (id: string) => ({ id, url: `http://localhost:9000/${id}.png` })
  const colored = {
    id: "p",
    images: [image("shared"), image("black"), image("blue")],
    variants: [
      { id: "var_black", images: [image("black")] },
      { id: "var_blue", images: [image("blue")] },
      { id: "var_plain", images: [] },
    ],
  } as never
  const labels = {
    title: "Bandeja",
    thumbnailLabel: (number: number) => `Ver foto ${number}`,
  }
  const shown = (product: never, variantId?: string) =>
    toGalleryImages(product, labels, variantId).map((item) => item.id)

  it("shows every image when no variant is selected", () => {
    expect(shown(colored)).toEqual(["shared", "black", "blue"])
  })

  it("shows the selected variant's images first, then the shared ones, without other variants' images", () => {
    expect(shown(colored, "var_blue")).toEqual(["blue", "shared"])
  })

  it("numbers the thumbnails in the order they are shown", () => {
    expect(
      toGalleryImages(colored, labels, "var_blue").map(
        (item) => item.thumbnailLabel,
      ),
    ).toEqual(["Ver foto 1", "Ver foto 2"])
  })

  it("shows the shared images when the selected variant has none", () => {
    expect(shown(colored, "var_plain")).toEqual(["shared"])
  })

  it("shows every image when the selected variant has none and none is shared", () => {
    const allAssigned = {
      id: "p",
      images: [image("black"), image("blue")],
      variants: [
        { id: "var_black", images: [image("black")] },
        { id: "var_blue", images: [image("blue")] },
        { id: "var_plain", images: [] },
      ],
    } as never

    expect(shown(allAssigned, "var_plain")).toEqual(["black", "blue"])
  })
})

describe("toDetailRows", () => {
  const labels = {
    material: "Material",
    dimensions: "Dimensiones",
    weight: "Peso",
    dimensionsValue: ({
      length,
      width,
      height,
    }: {
      length: number
      width: number
      height: number
    }) => `${length} × ${width} × ${height} cm`,
    weightValue: (value: number) => `${value} g`,
  }

  it("lists only the data the product has", () => {
    expect(
      toDetailRows({ material: "PLA", weight: 120 } as never, labels),
    ).toEqual([
      { label: "Material", value: "PLA" },
      { label: "Peso", value: "120 g" },
    ])
  })

  it("lists dimensions only when length, width and height exist", () => {
    expect(toDetailRows({ length: 10, width: 5 } as never, labels)).toEqual([])
    expect(
      toDetailRows({ length: 10, width: 5, height: 20 } as never, labels),
    ).toEqual([{ label: "Dimensiones", value: "10 × 5 × 20 cm" }])
  })

  it("is empty when the product has no details", () => {
    expect(toDetailRows({} as never, labels)).toEqual([])
  })

  it("prefers the dimensions of the chosen variant", () => {
    const sized = { length: 10, width: 5, height: 20 } as never

    expect(
      toDetailRows(sized, labels, {
        length: 6,
        width: 7.5,
        height: 15,
      } as never),
    ).toEqual([{ label: "Dimensiones", value: "6 × 7.5 × 15 cm" }])
    expect(toDetailRows(sized, labels, { height: 15 } as never)).toEqual([
      { label: "Dimensiones", value: "10 × 5 × 20 cm" },
    ])
  })
})
