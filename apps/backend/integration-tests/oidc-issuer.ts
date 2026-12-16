import { createHash, randomBytes } from "node:crypto"
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http"
import type { AddressInfo } from "node:net"

export type Account = {
  sub: string
  email?: string
  name?: string
  givenName?: string
  familyName?: string
  groups: string[]
}

export type Tampering = {
  audience?: string
  issuer?: string
  nonce?: string
  foreignKey?: boolean
}

export type OidcIssuer = {
  url: string
  authorizationEndpoint: string
  clientId: string
  clientSecret: string
  tampering: Tampering
  approve(authorizationUrl: string, account: Account): URL
  close(): Promise<void>
}

type Grant = {
  account: Account
  redirectUri: string
  codeChallenge: string
  nonce: string
}

const KEY_ID = "fake-issuer-key"

function randomToken() {
  return randomBytes(24).toString("base64url")
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, {
    "content-type": "application/json",
    "cache-control": "no-store",
  })
  res.end(JSON.stringify(body))
}

async function readForm(req: IncomingMessage) {
  const chunks: Buffer[] = []
  for await (const chunk of req) {
    chunks.push(chunk as Buffer)
  }
  return new URLSearchParams(Buffer.concat(chunks).toString("utf8"))
}

function clientCredentials(req: IncomingMessage, form: URLSearchParams) {
  const header = req.headers.authorization
  if (header?.startsWith("Basic ")) {
    const [id, secret] = Buffer.from(header.slice(6), "base64")
      .toString("utf8")
      .split(":")
      .map(decodeURIComponent)
    return { id, secret }
  }
  return { id: form.get("client_id"), secret: form.get("client_secret") }
}

function userInfoClaims(account: Account) {
  const claims: Record<string, unknown> = {
    sub: account.sub,
    email: account.email,
    email_verified: false,
    name: account.name,
    given_name: account.givenName ?? account.name,
    family_name: account.familyName,
    preferred_username: account.sub,
    groups: account.groups,
  }
  return Object.fromEntries(
    Object.entries(claims).filter(([, value]) => value !== undefined),
  )
}

export type IssuerOptions = {
  port?: number
  clientSecret?: string
}

export async function startOidcIssuer({
  port = 0,
  clientSecret = randomToken(),
}: IssuerOptions = {}): Promise<OidcIssuer> {
  const { exportJWK, generateKeyPair, SignJWT } = await import("jose")
  const signing = await generateKeyPair("RS256", { extractable: true })
  const foreign = await generateKeyPair("RS256")
  const publicJwk = {
    ...(await exportJWK(signing.publicKey)),
    kid: KEY_ID,
    alg: "RS256",
    use: "sig",
  }
  const grants = new Map<string, Grant>()
  const accessTokens = new Map<string, Account>()
  const tampering: Tampering = {}
  const clientId = "medusa-admin"
  const endpoints = {
    discovery: `/application/o/${clientId}/.well-known/openid-configuration`,
    jwks: `/application/o/${clientId}/jwks/`,
    authorize: "/application/o/authorize/",
    token: "/application/o/token/",
    userinfo: "/application/o/userinfo/",
  }
  let origin = ""
  let url = ""

  async function issueTokens(grant: Grant) {
    const accessToken = randomToken()
    accessTokens.set(accessToken, grant.account)
    const idToken = await new SignJWT({ nonce: tampering.nonce ?? grant.nonce })
      .setProtectedHeader({ alg: "RS256", kid: KEY_ID })
      .setIssuer(tampering.issuer ?? url)
      .setAudience(tampering.audience ?? clientId)
      .setSubject(grant.account.sub)
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(tampering.foreignKey ? foreign.privateKey : signing.privateKey)
    return {
      access_token: accessToken,
      token_type: "Bearer",
      expires_in: 300,
      id_token: idToken,
    }
  }

  async function token(req: IncomingMessage, res: ServerResponse) {
    const form = await readForm(req)
    const client = clientCredentials(req, form)
    if (client.id !== clientId || client.secret !== clientSecret) {
      return sendJson(res, 401, { error: "invalid_client" })
    }
    const code = form.get("code") ?? ""
    const grant = grants.get(code)
    grants.delete(code)
    const verifier = form.get("code_verifier") ?? ""
    const challenge = createHash("sha256").update(verifier).digest("base64url")
    if (
      form.get("grant_type") !== "authorization_code" ||
      !grant ||
      form.get("redirect_uri") !== grant.redirectUri ||
      challenge !== grant.codeChallenge
    ) {
      return sendJson(res, 400, { error: "invalid_grant" })
    }
    return sendJson(res, 200, await issueTokens(grant))
  }

  function userInfo(req: IncomingMessage, res: ServerResponse) {
    const header = req.headers.authorization ?? ""
    const account = accessTokens.get(header.replace(/^Bearer /, ""))
    if (!account) {
      return sendJson(res, 401, { error: "invalid_token" })
    }
    return sendJson(res, 200, userInfoClaims(account))
  }

  const server = createServer((req, res) => {
    const path = new URL(req.url ?? "/", origin).pathname
    if (req.method === "GET" && path === endpoints.discovery) {
      return sendJson(res, 200, {
        issuer: url,
        authorization_endpoint: origin + endpoints.authorize,
        token_endpoint: origin + endpoints.token,
        userinfo_endpoint: origin + endpoints.userinfo,
        jwks_uri: origin + endpoints.jwks,
        response_types_supported: ["code"],
        subject_types_supported: ["public"],
        id_token_signing_alg_values_supported: ["RS256"],
        code_challenge_methods_supported: ["S256"],
        token_endpoint_auth_methods_supported: [
          "client_secret_basic",
          "client_secret_post",
        ],
      })
    }
    if (req.method === "GET" && path === endpoints.jwks) {
      return sendJson(res, 200, { keys: [publicJwk] })
    }
    if (req.method === "POST" && path === endpoints.token) {
      return void token(req, res)
    }
    if (req.method === "GET" && path === endpoints.userinfo) {
      return userInfo(req, res)
    }
    return sendJson(res, 404, { error: "not_found" })
  })

  await new Promise<void>((resolve) =>
    server.listen(port, "127.0.0.1", resolve),
  )
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  url = `${origin}/application/o/${clientId}/`

  return {
    url,
    authorizationEndpoint: origin + endpoints.authorize,
    clientId,
    clientSecret,
    tampering,
    approve(authorizationUrl, account) {
      const request = new URL(authorizationUrl)
      const params = request.searchParams
      if (
        request.origin + request.pathname !== origin + endpoints.authorize ||
        params.get("client_id") !== clientId ||
        params.get("response_type") !== "code" ||
        params.get("code_challenge_method") !== "S256"
      ) {
        throw new Error(`Unexpected authorization request: ${authorizationUrl}`)
      }
      const code = randomToken()
      grants.set(code, {
        account,
        redirectUri: params.get("redirect_uri") ?? "",
        codeChallenge: params.get("code_challenge") ?? "",
        nonce: params.get("nonce") ?? "",
      })
      const redirect = new URL(params.get("redirect_uri") ?? "")
      redirect.searchParams.set("code", code)
      redirect.searchParams.set("state", params.get("state") ?? "")
      return redirect
    },
    close() {
      server.closeAllConnections()
      return new Promise((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      )
    },
  }
}
