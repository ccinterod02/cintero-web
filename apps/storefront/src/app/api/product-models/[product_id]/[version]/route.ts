type Props = {
  params: Promise<{ product_id: string; version: string }>
}

const PRODUCT_ID = /^prod_[A-Za-z0-9]+$/

const refuse = (status: number) =>
  new Response(null, { status, headers: { "cache-control": "no-store" } })

export async function GET(_request: Request, { params }: Props) {
  const { product_id, version } = await params
  if (!PRODUCT_ID.test(product_id)) {
    return refuse(404)
  }

  let file: Response
  try {
    file = await fetch(
      `${process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL}/store/product-models/${product_id}/file`,
      {
        headers: {
          "x-publishable-api-key":
            process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY!,
        },
        cache: "no-store",
      },
    )
  } catch {
    return refuse(502)
  }

  if (!file.ok || file.headers.get("etag") !== `"${version}"`) {
    await file.body?.cancel()
    return refuse(file.status >= 500 ? 502 : 404)
  }

  return new Response(file.body, {
    headers: {
      "content-type": "model/gltf-binary",
      "cache-control": "public, max-age=86400",
    },
  })
}
