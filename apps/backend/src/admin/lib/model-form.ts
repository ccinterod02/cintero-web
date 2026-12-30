export type Color = { slug: string; name: string; hex: string }

export type PartRow = {
  id: string
  fileName: string
  material: string
  file: string | null
  failed: boolean
}

export type ColorRow = { id: string; colors: Record<string, string> }

export type SizeRow = { id: string; height: string; price: string }

export type ModelForm = {
  title: string
  parts: PartRow[]
  rows: ColorRow[]
  ticked: string[]
  sizes: SizeRow[]
  viewer: boolean
}

export type Problem =
  | "title"
  | "parts"
  | "uploading"
  | "partName"
  | "colors"
  | "repeatedColors"
  | "sizes"
  | "repeatedSizes"
  | "sizeLimits"

const TALLEST_CM = 100
const HIGHEST_PRICE = 100_000
const MOST_SIZES = 6

let lastId = 0

export const newId = () => `row-${++lastId}`

export const emptyForm = (): ModelForm => ({
  title: "",
  parts: [],
  rows: [{ id: newId(), colors: {} }],
  ticked: [],
  sizes: [{ id: newId(), height: "", price: "" }],
  viewer: true,
})

export const partNameFromFile = (fileName: string) => {
  const words = fileName
    .replace(/\.stl$/i, "")
    .replace(/[_-]+/g, " ")
    .trim()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export const materialsOf = ({ parts }: ModelForm) => [
  ...new Set(parts.map(({ material }) => material.trim())),
]

const numberOf = (text: string) =>
  text.trim() ? Number(text.trim().replace(",", ".")) : Number.NaN

export const combinationName = (
  colors: Record<string, string>,
  materials: string[],
  palette: Color[],
) => {
  const names = materials
    .map(
      (material) =>
        palette.find(({ slug }) => slug === colors[material])?.name ?? "",
    )
    .filter(Boolean)
  return new Set(names).size === 1 ? names[0] : names.join(" / ")
}

const colorChoices = (form: ModelForm): Record<string, string>[] => {
  const materials = materialsOf(form)
  if (materials.length === 1) {
    return form.ticked.map((slug) => ({ [materials[0]]: slug }))
  }
  return form.rows.map(({ colors }) =>
    Object.fromEntries(
      materials.map((material) => [material, colors[material] ?? ""]),
    ),
  )
}

const hasRepeated = (values: unknown[]) =>
  new Set(values.map((value) => JSON.stringify(value))).size !== values.length

export const problemsOf = (form: ModelForm): Problem[] => {
  const problems: Problem[] = []
  if (!form.title.trim()) problems.push("title")
  if (form.parts.length === 0) problems.push("parts")
  if (form.parts.some(({ file }) => !file)) problems.push("uploading")
  if (form.parts.some(({ material }) => !material.trim())) {
    problems.push("partName")
  }
  const choices = colorChoices(form)
  if (
    choices.length === 0 ||
    choices.some((colors) => Object.values(colors).some((slug) => !slug))
  ) {
    problems.push("colors")
  } else if (hasRepeated(choices)) {
    problems.push("repeatedColors")
  }
  const sizes = form.sizes.map(({ height, price }) => [
    numberOf(height),
    numberOf(price),
  ])
  if (sizes.length === 0 || sizes.flat().some((value) => !(value > 0))) {
    problems.push("sizes")
  } else if (hasRepeated(sizes.map(([height]) => height))) {
    problems.push("repeatedSizes")
  }
  if (
    sizes.length > MOST_SIZES ||
    sizes.some(
      ([height, price]) => height > TALLEST_CM || price > HIGHEST_PRICE,
    )
  ) {
    problems.push("sizeLimits")
  }
  return problems
}

export const toRequest = (form: ModelForm, palette: Color[]) => {
  const materials = materialsOf(form)
  const order = palette.map(({ slug }) => slug)
  const choices = colorChoices({
    ...form,
    ticked: [...form.ticked].sort(
      (a, b) => order.indexOf(a) - order.indexOf(b),
    ),
  })
  return {
    title: form.title.trim(),
    parts: form.parts.map(({ file, material }) => ({
      file: file!,
      material: material.trim(),
    })),
    combinations: choices.map((colors) => ({
      name: combinationName(colors, materials, palette),
      colors,
    })),
    sizes: form.sizes.map(({ height, price }) => ({
      height: numberOf(height),
      price: numberOf(price),
    })),
    viewer: form.viewer,
  }
}
