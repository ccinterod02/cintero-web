import { Modules } from "@medusajs/framework/utils"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { startOidcIssuer, type Account, type OidcIssuer } from "../oidc-issuer"

jest.setTimeout(60 * 1000)

const ISSUER_PORT = 9471
const CLIENT_SECRET = "integration-client-secret"
const CALLBACK_URL = "http://localhost:9000/app/login?auth_provider=authentik"
const ALLOWED_GROUP = "shop-admins"

process.env.AUTHENTIK_ISSUER = `http://127.0.0.1:${ISSUER_PORT}/application/o/medusa-admin/`
process.env.AUTHENTIK_CLIENT_ID = "medusa-admin"
process.env.AUTHENTIK_CLIENT_SECRET = CLIENT_SECRET
process.env.AUTHENTIK_CALLBACK_URL = CALLBACK_URL
process.env.AUTHENTIK_ALLOWED_GROUP = ALLOWED_GROUP

type Api = {
  get: (url: string, config?: object) => Promise<{ status: number; data: any }>
  post: (
    url: string,
    body?: object,
    config?: object,
  ) => Promise<{ status: number; data: any }>
}

const member: Account = {
  sub: "authentik-member",
  email: "member@example.test",
  name: "Ada Lovelace",
  givenName: "Ada",
  familyName: "Lovelace",
  groups: [ALLOWED_GROUP],
}

function tokenClaims(token: string) {
  return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString())
}

function bearer(token: string) {
  return { headers: { authorization: `Bearer ${token}` } }
}

function responseOf(error: { response?: { status: number; data: unknown } }) {
  if (!error.response) {
    throw error
  }
  return error.response
}

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let issuer: OidcIssuer
    const http = api as Api

    beforeAll(async () => {
      issuer = await startOidcIssuer({
        port: ISSUER_PORT,
        clientSecret: CLIENT_SECRET,
      })
    })

    afterAll(async () => {
      await issuer.close()
    })

    async function completeSignIn(account: Account) {
      const started = await http.post("/auth/user/authentik", {
        callback_url: CALLBACK_URL,
      })
      const redirect = issuer.approve(started.data.location, account)
      redirect.searchParams.delete("auth_provider")
      return http
        .get(`/auth/user/authentik/callback?${redirect.searchParams}`)
        .catch(responseOf)
    }

    async function signInAsAdmin(account: Account) {
      const callback = await completeSignIn(account)
      const provisioned = await http.post(
        "/auth/authentik/user",
        {},
        bearer(callback.data.token),
      )
      const refreshed = await http.post(
        "/auth/token/refresh",
        {},
        bearer(callback.data.token),
      )
      return { callback, provisioned, token: refreshed.data.token as string }
    }

    describe("Authentik sign-in", () => {
      it("is offered to admin users as a redirect sign-in next to email and password", async () => {
        const response = await http.get("/auth/user/providers")

        expect(response.status).toBe(200)
        expect(response.data.providers).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              id: "authentik",
              display_name: "Authentik",
              flow: "redirect",
            }),
            expect.objectContaining({ id: "emailpass" }),
          ]),
        )
      })

      it("is not offered to customers", async () => {
        const providers = await http.get("/auth/customer/providers")
        const attempt = await http
          .post("/auth/customer/authentik", { callback_url: CALLBACK_URL })
          .catch(responseOf)

        expect(
          providers.data.providers.map(
            (provider: { id: string }) => provider.id,
          ),
        ).not.toContain("authentik")
        expect(attempt.status).toBeGreaterThanOrEqual(400)
      })

      it("creates an admin for a group member on first sign-in", async () => {
        const { callback, provisioned, token } = await signInAsAdmin(member)

        expect(callback.status).toBe(200)
        expect(tokenClaims(callback.data.token).actor_id).toBe("")
        expect(provisioned.data.user).toMatchObject({
          email: member.email,
          first_name: "Ada",
          last_name: "Lovelace",
        })
        expect(tokenClaims(token).actor_id).toBe(provisioned.data.user.id)

        const me = await http.get("/admin/users/me", bearer(token))

        expect(me.status).toBe(200)
        expect(me.data.user.email).toBe(member.email)
      })

      it("signs a returning member straight in as the same admin", async () => {
        const first = await signInAsAdmin(member)

        const again = await completeSignIn(member)

        expect(again.status).toBe(200)
        expect(tokenClaims(again.data.token).actor_id).toBe(
          first.provisioned.data.user.id,
        )
      })

      it("links a group member to the existing admin with the same email", async () => {
        const userModule = getContainer().resolve(Modules.USER)
        const existing = await userModule.createUsers({
          email: "existing@example.test",
        })

        const { provisioned } = await signInAsAdmin({
          ...member,
          sub: "authentik-existing",
          email: "existing@example.test",
        })

        expect(provisioned.data.user.id).toBe(existing.id)
        expect(
          await userModule.listUsers({ email: "existing@example.test" }),
        ).toHaveLength(1)
      })

      it("refuses a user outside the group and creates no admin", async () => {
        const outsider = await completeSignIn({
          ...member,
          sub: "authentik-outsider",
          email: "outsider@example.test",
          groups: ["staff"],
        })

        expect(outsider.status).toBe(401)
        expect(
          await getContainer()
            .resolve(Modules.USER)
            .listUsers({ email: "outsider@example.test" }),
        ).toHaveLength(0)
      })

      it("keeps email and password sign-in for admins", async () => {
        const credentials = {
          email: "break-glass@example.test",
          password: "a-long-break-glass-password",
        }

        const registered = await http.post(
          "/auth/user/emailpass/register",
          credentials,
        )
        const signedIn = await http.post("/auth/user/emailpass", credentials)

        expect(registered.status).toBe(200)
        expect(signedIn.status).toBe(200)
        expect(signedIn.data.token).toEqual(expect.any(String))
      })

      it("keeps email and password sign-in for customers", async () => {
        const credentials = {
          email: "customer@example.test",
          password: "a-long-customer-password",
        }

        const registered = await http.post(
          "/auth/customer/emailpass/register",
          credentials,
        )
        const signedIn = await http.post(
          "/auth/customer/emailpass",
          credentials,
        )

        expect(registered.status).toBe(200)
        expect(signedIn.status).toBe(200)
        expect(signedIn.data.token).toEqual(expect.any(String))
      })
    })

    describe("Authentik sign-in hardening", () => {
      async function startLogin() {
        const started = await http.post("/auth/user/authentik", {})
        return started.data.location as string
      }

      async function callback(
        actor: string,
        location: string,
        account: Account,
      ) {
        const redirect = issuer.approve(location, account)
        redirect.searchParams.delete("auth_provider")
        return http
          .get(`/auth/${actor}/authentik/callback?${redirect.searchParams}`)
          .catch(responseOf)
      }

      it("refuses a customer callback", async () => {
        const response = await callback("customer", await startLogin(), member)

        expect(response.status).toBe(400)
        expect(response.data.token).toBeUndefined()
      })

      it("refuses a state that was already used", async () => {
        const location = await startLogin()
        const first = await callback("user", location, member)

        const replay = await callback("user", location, member)

        expect(first.status).toBe(200)
        expect(replay.status).toBe(401)
        expect(replay.data.token).toBeUndefined()
      })

      it.each(["shop-admins-2", "Shop-Admins", " shop-admins"])(
        "refuses the look-alike group %p",
        async (group) => {
          const response = await callback("user", await startLogin(), {
            ...member,
            sub: `look-alike-${group}`,
            groups: [group],
          })

          expect(response.status).toBe(401)
          expect(response.data.token).toBeUndefined()
        },
      )

      it("refuses groups sent as a single string", async () => {
        const response = await callback("user", await startLogin(), {
          ...member,
          sub: "groups-as-string",
          groups: ALLOWED_GROUP as unknown as string[],
        })

        expect(response.status).toBe(401)
        expect(response.data.token).toBeUndefined()
      })

      it("refuses an empty email", async () => {
        const response = await callback("user", await startLogin(), {
          ...member,
          sub: "empty-email",
          email: "",
        })

        expect(response.status).toBe(401)
        expect(response.data.token).toBeUndefined()
      })
    })
  },
})
