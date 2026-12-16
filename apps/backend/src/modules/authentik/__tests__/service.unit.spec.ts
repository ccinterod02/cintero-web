import type {
  AuthIdentityDTO,
  AuthIdentityProviderService,
  Logger,
} from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import {
  startOidcIssuer,
  type Account,
  type OidcIssuer,
} from "../../../../integration-tests/oidc-issuer"
import AuthentikAuthProvider from "../service"

const callbackUrl =
  "https://admin.example.test/app/login?auth_provider=authentik"
const allowedGroup = "shop-admins"

const member: Account = {
  sub: "member-sub",
  email: "member@example.test",
  name: "Ada Lovelace",
  givenName: "Ada",
  familyName: "Lovelace",
  groups: ["staff", allowedGroup],
}

function createIdentityStore() {
  const identities = new Map<string, AuthIdentityDTO>()
  const states = new Map<string, Record<string, unknown>>()

  function toIdentity(
    entityId: string,
    userMetadata: Record<string, unknown> = {},
  ): AuthIdentityDTO {
    const id = identities.get(entityId)?.id ?? `authid_${identities.size + 1}`
    return {
      id,
      provider_identities: [
        {
          id: `provid_${id}`,
          provider: "authentik",
          entity_id: entityId,
          auth_identity_id: id,
          user_metadata: userMetadata,
        },
      ],
    }
  }

  const service: AuthIdentityProviderService = {
    async retrieve({ entity_id }) {
      const identity = identities.get(entity_id)
      if (!identity) {
        throw new MedusaError(MedusaError.Types.NOT_FOUND, "not found")
      }
      return identity
    },
    async create({ entity_id, user_metadata }) {
      const identity = toIdentity(entity_id, user_metadata)
      identities.set(entity_id, identity)
      return identity
    },
    async update(entity_id, { user_metadata }) {
      const identity = toIdentity(entity_id, user_metadata)
      identities.set(entity_id, identity)
      return identity
    },
    async setState(key, value) {
      states.set(key, value)
    },
    async getState(key) {
      const value = states.get(key) ?? null
      states.delete(key)
      return value
    },
  }

  return { service, identities }
}

const logger = {
  warn: jest.fn(),
  error: jest.fn(),
  info: jest.fn(),
  debug: jest.fn(),
}

describe("AuthentikAuthProvider", () => {
  let issuer: OidcIssuer
  let provider: AuthentikAuthProvider
  let store: ReturnType<typeof createIdentityStore>

  beforeAll(async () => {
    issuer = await startOidcIssuer()
  })

  afterAll(async () => {
    await issuer.close()
  })

  function createProvider(issuerUrl: string, clientSecret: string) {
    return new AuthentikAuthProvider(
      { logger: logger as unknown as Logger },
      {
        issuer: issuerUrl,
        clientId: issuer.clientId,
        clientSecret,
        callbackUrl,
        allowedGroup,
      },
    )
  }

  beforeEach(() => {
    jest.clearAllMocks()
    Object.keys(issuer.tampering).forEach(
      (key) => delete issuer.tampering[key as keyof typeof issuer.tampering],
    )
    store = createIdentityStore()
    provider = createProvider(issuer.url, issuer.clientSecret)
  })

  async function startLogin() {
    const started = await provider.authenticate(
      { body: { callback_url: "https://attacker.example.test/steal" } },
      store.service,
    )
    return started.location ?? ""
  }

  function callbackQuery(redirect: URL) {
    const query = Object.fromEntries(redirect.searchParams)
    delete query.auth_provider
    return query
  }

  async function signIn(account: Account) {
    const redirect = issuer.approve(await startLogin(), account)
    return provider.validateCallback(
      { query: callbackQuery(redirect) },
      store.service,
    )
  }

  it("is listed as Authentik", () => {
    expect(AuthentikAuthProvider.identifier).toBe("authentik")
    expect(provider.displayName).toBe("Authentik")
  })

  it("starts the login at the issuer with PKCE, state, nonce and the configured callback URL", async () => {
    const location = new URL(await startLogin())

    expect(location.origin + location.pathname).toBe(
      issuer.authorizationEndpoint,
    )
    expect(location.searchParams.get("client_id")).toBe(issuer.clientId)
    expect(location.searchParams.get("redirect_uri")).toBe(callbackUrl)
    expect(location.searchParams.get("response_type")).toBe("code")
    expect(location.searchParams.get("scope")).toBe("openid email profile")
    expect(location.searchParams.get("code_challenge_method")).toBe("S256")
    expect(location.searchParams.get("code_challenge")).toBeTruthy()
    expect(location.searchParams.get("state")).toBeTruthy()
    expect(location.searchParams.get("nonce")).toBeTruthy()
  })

  it("signs in a member of the allowed group and stores their email and name", async () => {
    const result = await signIn(member)

    expect(result.success).toBe(true)
    expect(result.authIdentity?.provider_identities?.[0]).toMatchObject({
      entity_id: member.sub,
      user_metadata: {
        email: member.email,
        given_name: "Ada",
        family_name: "Lovelace",
      },
    })
    expect(
      store.identities.get(member.sub)?.provider_identities?.[0],
    ).toMatchObject({
      user_metadata: { email: member.email },
    })
  })

  it("keeps the same identity and refreshes the email when a known member signs in again", async () => {
    const first = await signIn(member)
    const second = await signIn({ ...member, email: "ada@example.test" })

    expect(second.success).toBe(true)
    expect(second.authIdentity?.id).toBe(first.authIdentity?.id)
    expect(store.identities.size).toBe(1)
    expect(
      store.identities.get(member.sub)?.provider_identities?.[0],
    ).toMatchObject({
      user_metadata: { email: "ada@example.test" },
    })
  })

  it("rejects a user outside the allowed group without storing anything", async () => {
    const result = await signIn({
      ...member,
      groups: ["staff", `${allowedGroup}-readonly`],
    })

    expect(result).toEqual({ success: false, error: expect.any(String) })
    expect(store.identities.size).toBe(0)
    expect(logger.warn).toHaveBeenCalled()
    expect(logger.error).not.toHaveBeenCalled()
  })

  it("rejects a member without an email", async () => {
    const result = await signIn({ ...member, email: undefined })

    expect(result).toEqual({ success: false, error: expect.any(String) })
    expect(store.identities.size).toBe(0)
  })

  it("rejects a callback whose state was never issued", async () => {
    const redirect = issuer.approve(await startLogin(), member)
    redirect.searchParams.set("state", "forged-state")

    const result = await provider.validateCallback(
      { query: callbackQuery(redirect) },
      store.service,
    )

    expect(result).toEqual({ success: false, error: expect.any(String) })
    expect(store.identities.size).toBe(0)
  })

  it("rejects a state that was already used", async () => {
    const redirect = issuer.approve(await startLogin(), member)
    await provider.validateCallback(
      { query: callbackQuery(redirect) },
      store.service,
    )

    const replay = await provider.validateCallback(
      { query: callbackQuery(redirect) },
      store.service,
    )

    expect(replay).toEqual({ success: false, error: expect.any(String) })
  })

  it("rejects a callback that carries an error from the issuer", async () => {
    const location = new URL(await startLogin())

    const result = await provider.validateCallback(
      {
        query: {
          error: "access_denied",
          state: location.searchParams.get("state") ?? "",
        },
      },
      store.service,
    )

    expect(result).toEqual({ success: false, error: expect.any(String) })
    expect(store.identities.size).toBe(0)
  })

  it.each([
    ["signed with a key the issuer does not publish", { foreignKey: true }],
    ["issued for another client", { audience: "another-client" }],
    [
      "issued by another issuer",
      { issuer: "https://other-issuer.example.test" },
    ],
    ["carrying a different nonce", { nonce: "other-nonce" }],
  ])("rejects an ID token %s", async (_case, tampering) => {
    Object.assign(issuer.tampering, tampering)

    const result = await signIn(member)

    expect(result).toEqual({ success: false, error: expect.any(String) })
    expect(store.identities.size).toBe(0)
  })

  it("fails to start the login while the issuer is unreachable and recovers once it is back", async () => {
    const standIn = await startOidcIssuer()
    const port = new URL(standIn.url).port
    await standIn.close()
    const unreachable = createProvider(standIn.url, "secret")

    const down = await unreachable.authenticate({}, store.service)

    expect(down).toEqual({ success: false, error: expect.any(String) })
    expect(logger.error).toHaveBeenCalled()

    const restored = await startOidcIssuer({
      port: Number(port),
      clientSecret: "secret",
    })
    try {
      const up = await unreachable.authenticate({}, store.service)

      expect(up.success).toBe(true)
      expect(up.location?.startsWith(restored.authorizationEndpoint)).toBe(true)
    } finally {
      await restored.close()
    }
  })

  describe("validateOptions", () => {
    const options = {
      issuer: "https://auth.example.test/application/o/medusa/",
      clientId: "client",
      clientSecret: "secret",
      callbackUrl,
      allowedGroup,
    }

    it("accepts a complete https configuration", () => {
      expect(() => AuthentikAuthProvider.validateOptions(options)).not.toThrow()
    })

    it.each([
      "issuer",
      "clientId",
      "clientSecret",
      "callbackUrl",
      "allowedGroup",
    ])("requires %s", (key) => {
      expect(() =>
        AuthentikAuthProvider.validateOptions({ ...options, [key]: "" }),
      ).toThrow(key)
    })

    it("accepts a plain http issuer on the local machine", () => {
      expect(() =>
        AuthentikAuthProvider.validateOptions({
          ...options,
          issuer: "http://127.0.0.1:9000/application/o/medusa/",
        }),
      ).not.toThrow()
    })

    it("names the issuer option when the issuer is not a URL", () => {
      expect(() =>
        AuthentikAuthProvider.validateOptions({
          ...options,
          issuer: "auth.example.test/application/o/medusa/",
        }),
      ).toThrow("issuer")
    })

    it("refuses a plain http issuer outside the local machine", () => {
      expect(() =>
        AuthentikAuthProvider.validateOptions({
          ...options,
          issuer: "http://auth.example.test/application/o/medusa/",
        }),
      ).toThrow("issuer")
    })
  })
})
