import { expect, test } from "@playwright/test"
import { createAdminClient, findOrderByEmail } from "./admin-api"

test("a customer buys a product from the catalog and the order reaches the backend", async ({
  page,
}) => {
  const email = `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`

  await page.goto("/es")
  await expect(
    page.getByRole("heading", { level: 1, name: /Objetos impresos en 3D/ }),
  ).toBeVisible()

  await page.getByRole("link", { name: "Ver el catálogo" }).first().click()
  await expect(page).toHaveURL(/\/es\/store/)
  const productLink = page.locator("main a[href*='/products/']").first()
  await expect(productLink).toBeVisible()
  await productLink.click()

  await expect(page).toHaveURL(/\/es\/products\//)
  const productTitle = (
    await page.getByRole("heading", { level: 1 }).innerText()
  ).trim()

  const radioGroups = page.getByRole("radiogroup")
  const groupCount = await radioGroups.count()
  for (let index = 0; index < groupCount; index++) {
    await radioGroups.nth(index).getByRole("radio").first().check()
  }

  const addToCart = page.getByRole("button", { name: "Añadir al carrito" })
  await expect(addToCart).toBeEnabled()
  await addToCart.click()

  const confirmation = page.getByRole("status")
  await expect(confirmation).toContainText(productTitle)
  await expect(page).toHaveURL(/\/es\/products\//)
  await expect(
    confirmation.getByRole("button", { name: "Seguir comprando" }),
  ).toBeVisible()
  await confirmation.getByRole("link", { name: "Ver carrito" }).click()

  await expect(page).toHaveURL(/\/es\/cart/)
  await expect(page.getByText(productTitle).first()).toBeVisible()
  await page.getByRole("link", { name: "Continuar" }).click()

  await expect(page).toHaveURL(/\/es\/checkout/)
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Nombre y apellidos").fill("Ana Prueba García")
  await page.getByLabel("Teléfono").fill("600123456")
  await page.getByRole("checkbox").check()
  await page.getByRole("button", { name: "Enviar pedido" }).click()

  await expect(page).toHaveURL(/\/es\/order\//)
  await expect(
    page.getByRole("heading", { level: 1, name: /Pedido recibido/ }),
  ).toBeVisible()
  await expect(page.getByText("Número de pedido:")).toBeVisible()

  const admin = await createAdminClient()
  await expect
    .poll(async () => (await findOrderByEmail(admin, email))?.email, {
      timeout: 30_000,
    })
    .toBe(email)
  const order = await findOrderByEmail(admin, email)
  expect(order?.items).toHaveLength(1)
  expect(order?.items[0].quantity).toBe(1)
  expect(productTitle).toContain(order!.items[0].title.split(" ")[0])
  await admin.dispose()
})
