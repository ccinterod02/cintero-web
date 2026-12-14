import { request, type APIRequestContext } from "@playwright/test"

export const backendUrl = process.env.E2E_BACKEND_URL ?? "http://localhost:9000"

function requireEnv(name: string) {
  const value = process.env[name]
  if (!value) {
    throw new Error(`${name} is required`)
  }
  return value
}

export type AdminOrder = {
  id: string
  display_id: number
  email: string
  items: { title: string; quantity: number }[]
}

export async function createAdminClient(): Promise<APIRequestContext> {
  const anonymous = await request.newContext({ baseURL: backendUrl })
  const response = await anonymous.post("/auth/user/emailpass", {
    data: {
      email: requireEnv("E2E_ADMIN_EMAIL"),
      password: requireEnv("E2E_ADMIN_PASSWORD"),
    },
  })
  if (!response.ok()) {
    throw new Error(`Admin login failed with status ${response.status()}`)
  }
  const { token } = await response.json()
  await anonymous.dispose()

  return request.newContext({
    baseURL: backendUrl,
    extraHTTPHeaders: { Authorization: `Bearer ${token}` },
  })
}

export async function findOrderByEmail(
  admin: APIRequestContext,
  email: string,
): Promise<AdminOrder | undefined> {
  const response = await admin.get("/admin/orders", {
    params: { q: email, fields: "id,display_id,email,*items" },
  })
  if (!response.ok()) {
    throw new Error(
      `Admin orders query failed with status ${response.status()}`,
    )
  }
  const { orders } = (await response.json()) as { orders: AdminOrder[] }
  return orders.find((order) => order.email === email)
}
