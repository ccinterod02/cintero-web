import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { generateJwtToken, Modules } from "@medusajs/framework/utils"

jest.setTimeout(120 * 1000)

const fileBackendUrl = "https://files.example.invalid/static"

process.env.FILE_BACKEND_URL = fileBackendUrl

medusaIntegrationTestRunner({
  inApp: true,
  testSuite: ({ api, getContainer }) => {
    describe("uploaded file urls", () => {
      let headers: Record<string, string>

      beforeAll(async () => {
        const container = getContainer()
        const user = await container.resolve(Modules.USER).createUsers({
          email: "admin@example.invalid",
        })
        const authIdentity = await container
          .resolve(Modules.AUTH)
          .createAuthIdentities({
            provider_identities: [
              { provider: "emailpass", entity_id: "admin@example.invalid" },
            ],
            app_metadata: { user_id: user.id },
          })
        const token = generateJwtToken(
          {
            actor_id: user.id,
            actor_type: "user",
            auth_identity_id: authIdentity.id,
            app_metadata: { user_id: user.id },
          },
          {
            secret: process.env.JWT_SECRET || "supersecret",
            expiresIn: "1d",
            jwtOptions: {},
          },
        )
        headers = { authorization: `Bearer ${token}` }
      })

      it("publishes file urls under the configured base", async () => {
        const form = new FormData()
        form.append(
          "files",
          new Blob(["tiny"], { type: "text/plain" }),
          "tiny.txt",
        )

        const { data } = await api.post("/admin/uploads", form, { headers })

        expect(data.files).toHaveLength(1)
        expect(data.files[0].url.startsWith(`${fileBackendUrl}/`)).toBe(true)
      })
    })
  },
})
