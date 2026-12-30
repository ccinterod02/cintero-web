import {
  combinationName,
  emptyForm,
  materialsOf,
  partNameFromFile,
  problemsOf,
  toRequest,
  type Color,
  type ModelForm,
} from "../model-form"

const palette: Color[] = [
  { slug: "blanco-marfil", name: "Blanco marfil", hex: "F1EBDF" },
  { slug: "marron-cacao", name: "Marrón cacao", hex: "6F5034" },
  { slug: "carbon", name: "Carbón", hex: "2B2B2D" },
]

const part = (
  id: string,
  material: string,
  file: string | null = `${id}.stl`,
) => ({
  id,
  fileName: `${id}.stl`,
  material,
  file,
  failed: false,
})

const form = (changes: Partial<ModelForm> = {}): ModelForm => ({
  ...emptyForm(),
  title: "Ciervo",
  parts: [part("a", "Cuerpo"), part("b", "Astas"), part("c", "Astas")],
  rows: [
    { id: "r1", colors: { Cuerpo: "blanco-marfil", Astas: "marron-cacao" } },
  ],
  sizes: [{ id: "s1", height: "22,5", price: "35.50" }],
  ...changes,
})

describe("model form", () => {
  it("names a part after its file", () => {
    expect(partNameFromFile("asta_derecha-montada.STL")).toBe(
      "Asta derecha montada",
    )
  })

  it("groups the files that share a colour", () => {
    expect(materialsOf(form())).toEqual(["Cuerpo", "Astas"])
  })

  it("names a combination after its colours without repeating them", () => {
    const name = (colors: Record<string, string>) =>
      combinationName(colors, ["Cuerpo", "Astas"], palette)

    expect(name({ Cuerpo: "blanco-marfil", Astas: "marron-cacao" })).toBe(
      "Blanco marfil / Marrón cacao",
    )
    expect(name({ Cuerpo: "carbon", Astas: "carbon" })).toBe("Carbón")
  })

  it("gives different names to different combinations of three parts", () => {
    const name = (...slugs: string[]) =>
      combinationName(
        { Cuerpo: slugs[0], Astas: slugs[1], Base: slugs[2] },
        ["Cuerpo", "Astas", "Base"],
        palette,
      )

    expect(name("carbon", "marron-cacao", "carbon")).toBe(
      "Carbón / Marrón cacao / Carbón",
    )
    expect(name("carbon", "marron-cacao", "marron-cacao")).toBe(
      "Carbón / Marrón cacao / Marrón cacao",
    )
    expect(name("carbon", "carbon", "carbon")).toBe("Carbón")
  })

  it("turns the form into the request the server expects", () => {
    expect(problemsOf(form())).toEqual([])
    expect(toRequest(form({ title: "  Ciervo " }), palette)).toEqual({
      title: "Ciervo",
      parts: [
        { file: "a.stl", material: "Cuerpo" },
        { file: "b.stl", material: "Astas" },
        { file: "c.stl", material: "Astas" },
      ],
      combinations: [
        {
          name: "Blanco marfil / Marrón cacao",
          colors: { Cuerpo: "blanco-marfil", Astas: "marron-cacao" },
        },
      ],
      sizes: [{ height: 22.5, price: 35.5 }],
      viewer: true,
    })
  })

  it("makes one combination per ticked colour for a piece in one colour", () => {
    const single = form({
      parts: [part("a", "Pieza")],
      rows: [],
      ticked: ["carbon", "blanco-marfil"],
    })

    expect(problemsOf(single)).toEqual([])
    expect(toRequest(single, palette).combinations).toEqual([
      { name: "Blanco marfil", colors: { Pieza: "blanco-marfil" } },
      { name: "Carbón", colors: { Pieza: "carbon" } },
    ])
  })

  it.each<[string, Partial<ModelForm>, string]>([
    ["no title", { title: "  " }, "title"],
    ["no files", { parts: [] }, "parts"],
    ["a file still uploading", { parts: [part("a", "X", null)] }, "uploading"],
    ["a part without a name", { parts: [part("a", " ")] }, "partName"],
    ["no combinations", { rows: [] }, "colors"],
    [
      "a combination without all its colours",
      { rows: [{ id: "r", colors: { Cuerpo: "carbon" } }] },
      "colors",
    ],
    [
      "two equal combinations",
      {
        rows: [
          { id: "r1", colors: { Cuerpo: "carbon", Astas: "carbon" } },
          { id: "r2", colors: { Cuerpo: "carbon", Astas: "carbon" } },
        ],
      },
      "repeatedColors",
    ],
    ["no sizes", { sizes: [] }, "sizes"],
    [
      "a size without price",
      { sizes: [{ id: "s", height: "10", price: "" }] },
      "sizes",
    ],
    [
      "a price that is not a number",
      { sizes: [{ id: "s", height: "10", price: "x" }] },
      "sizes",
    ],
    [
      "two equal sizes",
      {
        sizes: [
          { id: "s1", height: "10", price: "5" },
          { id: "s2", height: "10,0", price: "6" },
        ],
      },
      "repeatedSizes",
    ],
    [
      "a height the server refuses",
      { sizes: [{ id: "s", height: "101", price: "5" }] },
      "sizeLimits",
    ],
    [
      "a price the server refuses",
      { sizes: [{ id: "s", height: "10", price: "100001" }] },
      "sizeLimits",
    ],
    [
      "an endless price",
      { sizes: [{ id: "s", height: "10", price: "Infinity" }] },
      "sizeLimits",
    ],
    [
      "more sizes than the server takes",
      {
        sizes: [1, 2, 3, 4, 5, 6, 7].map((height) => ({
          id: `s${height}`,
          height: `${height}`,
          price: "5",
        })),
      },
      "sizeLimits",
    ],
  ])("notices %s", (_name, changes, problem) => {
    expect(problemsOf(form(changes))).toContain(problem)
  })
})
