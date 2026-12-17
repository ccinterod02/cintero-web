export type CaptionProduct = {
  title: string
  description?: string | null
  handle: string
}

export const INSTAGRAM_CAPTION_LIMIT = 2200

const SEPARATOR = "\n\n"
const ELLIPSIS = "…"

const productUrl = (handle: string, storefrontUrl: string) =>
  new URL(`/es/products/${handle}`, storefrontUrl).href

const fitDescription = (
  description: string,
  fixedLength: number,
  limit: number,
) => {
  if (fixedLength + SEPARATOR.length + description.length <= limit) {
    return description
  }
  const room = limit - fixedLength - SEPARATOR.length - ELLIPSIS.length
  return room > 0 ? `${description.slice(0, room).trimEnd()}${ELLIPSIS}` : ""
}

const compose = (
  product: CaptionProduct,
  footer: string,
  limit = Number.POSITIVE_INFINITY,
) => {
  const title = product.title.trim()
  const fixedLength = title.length + SEPARATOR.length + footer.length
  const description = fitDescription(
    product.description?.trim() ?? "",
    fixedLength,
    limit,
  )
  return [title, description, footer].filter(Boolean).join(SEPARATOR)
}

export const buildInstagramCaption = (
  product: CaptionProduct,
  storefrontUrl: string,
): string =>
  compose(
    product,
    `Disponible en ${new URL(storefrontUrl).host}, enlace en la bio.`,
    INSTAGRAM_CAPTION_LIMIT,
  )

export const buildFacebookMessage = (
  product: CaptionProduct,
  storefrontUrl: string,
): string => compose(product, productUrl(product.handle, storefrontUrl))
