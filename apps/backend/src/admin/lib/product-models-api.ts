import type { Color, toRequest } from "./model-form"

export type ModelState = {
  status: "queued" | "rendering" | "ready" | "failed"
  error: string | null
  photos: number
  total: number
  viewer: boolean
  applied: boolean
}

const BASE = "/admin/product-models"

const call = async (path: string, init: RequestInit = {}) => {
  const response = await fetch(`${BASE}${path}`, {
    credentials: "include",
    ...init,
  })
  if (!response.ok) {
    const { message } = await response.json().catch(() => ({ message: "" }))
    throw Object.assign(new Error(message || response.statusText), {
      status: response.status,
    })
  }
  return response.json()
}

const post = (path: string, body: unknown = {}) =>
  call(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  })

export const getPalette = async (): Promise<Color[]> =>
  (await call("/palette")).colors

export const uploadPart = async (file: File): Promise<string> =>
  (
    await call("/files", {
      method: "POST",
      headers: { "content-type": "application/octet-stream" },
      body: file,
    })
  ).file

export const createProductModel = (
  request: ReturnType<typeof toRequest>,
): Promise<{ product_id: string }> => post("", request)

export const getModelState = async (
  productId: string,
): Promise<ModelState | null> => {
  try {
    return await call(`/${productId}`)
  } catch (error) {
    if ((error as { status?: number }).status === 404) return null
    throw error
  }
}

export const applyPhotos = (productId: string): Promise<ModelState> =>
  post(`/${productId}/apply`)

export const retryRender = (productId: string): Promise<ModelState> =>
  post(`/${productId}/retry`)
