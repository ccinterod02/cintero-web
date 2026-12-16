import type {
  AuthenticationInput,
  AuthenticationResponse,
  AuthIdentityDTO,
  AuthIdentityProviderService,
  Logger,
} from "@medusajs/framework/types"
import {
  AbstractAuthModuleProvider,
  MedusaError,
} from "@medusajs/framework/utils"

export type AuthentikOptions = {
  issuer: string
  clientId: string
  clientSecret: string
  callbackUrl: string
  allowedGroup: string
}

type Dependencies = {
  logger: Logger
}

const loadOauth = () => import("oauth4webapi")

type Oauth = Awaited<ReturnType<typeof loadOauth>>
type AuthorizationServer = Awaited<
  ReturnType<Oauth["processDiscoveryResponse"]>
>

const REQUIRED_OPTIONS = [
  "issuer",
  "clientId",
  "clientSecret",
  "callbackUrl",
  "allowedGroup",
] as const
const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"])
const SCOPE = "openid email profile"
const STATE_TTL_SECONDS = 600
const REJECTED = "Authentik sign-in was rejected"

function isLocalHttp(url: URL) {
  return url.protocol === "http:" && LOOPBACK_HOSTS.has(url.hostname)
}

function asString(value: unknown) {
  return typeof value === "string" && value ? value : undefined
}

function callbackParameters(query: AuthenticationInput["query"]) {
  const entries = Object.entries(query ?? {}).filter(
    (entry): entry is [string, string] => typeof entry[1] === "string",
  )
  return new URLSearchParams(entries)
}

class AuthentikAuthProvider extends AbstractAuthModuleProvider {
  static identifier = "authentik"
  static DISPLAY_NAME = "Authentik"

  protected readonly logger_: Logger
  protected readonly options_: AuthentikOptions
  private authorizationServer_?: Promise<AuthorizationServer>

  static validateOptions(options: Record<string, unknown>) {
    for (const key of REQUIRED_OPTIONS) {
      if (!asString(options[key])) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `Authentik provider requires the ${key} option`,
        )
      }
    }
    const issuer = URL.parse(options.issuer as string)
    if (!issuer) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Authentik provider requires a valid issuer URL",
      )
    }
    if (issuer.protocol !== "https:" && !isLocalHttp(issuer)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Authentik provider requires an https issuer",
      )
    }
  }

  constructor({ logger }: Dependencies, options: AuthentikOptions) {
    super()
    this.logger_ = logger
    this.options_ = options
  }

  async authenticate(
    _data: AuthenticationInput,
    authIdentityService: AuthIdentityProviderService,
  ): Promise<AuthenticationResponse> {
    try {
      const oauth = await loadOauth()
      const authorizationServer = await this.authorizationServer(oauth)
      if (!authorizationServer.authorization_endpoint) {
        return this.reject("the issuer publishes no authorization endpoint")
      }
      const codeVerifier = oauth.generateRandomCodeVerifier()
      const state = oauth.generateRandomState()
      const nonce = oauth.generateRandomNonce()
      await authIdentityService.setState(
        state,
        { codeVerifier, nonce },
        STATE_TTL_SECONDS,
      )
      const location = new URL(authorizationServer.authorization_endpoint)
      const parameters = {
        client_id: this.options_.clientId,
        redirect_uri: this.options_.callbackUrl,
        response_type: "code",
        scope: SCOPE,
        code_challenge: await oauth.calculatePKCECodeChallenge(codeVerifier),
        code_challenge_method: "S256",
        state,
        nonce,
      }
      for (const [key, value] of Object.entries(parameters)) {
        location.searchParams.set(key, value)
      }
      return { success: true, location: location.href }
    } catch (error) {
      return this.reject("the login could not start", error)
    }
  }

  async validateCallback(
    data: AuthenticationInput,
    authIdentityService: AuthIdentityProviderService,
  ): Promise<AuthenticationResponse> {
    const parameters = callbackParameters(data.query)
    const state = parameters.get("state")
    const stored = state ? await authIdentityService.getState(state) : null
    const codeVerifier = asString(stored?.codeVerifier)
    const nonce = asString(stored?.nonce)
    if (!state || !codeVerifier || !nonce) {
      return this.reject("unknown or expired state")
    }
    try {
      const claims = await this.exchangeCode(
        parameters,
        state,
        codeVerifier,
        nonce,
      )
      const groups = Array.isArray(claims.groups) ? claims.groups : []
      if (!groups.includes(this.options_.allowedGroup)) {
        return this.reject(
          `${claims.sub} is not in ${this.options_.allowedGroup}`,
        )
      }
      const email = asString(claims.email)
      if (!email) {
        return this.reject(`${claims.sub} has no email`)
      }
      const authIdentity = await this.upsertIdentity(
        authIdentityService,
        claims.sub,
        {
          email,
          given_name: asString(claims.given_name),
          family_name: asString(claims.family_name),
        },
      )
      return { success: true, authIdentity }
    } catch (error) {
      return this.reject("the callback could not be verified", error)
    }
  }

  private authorizationServer(oauth: Oauth) {
    this.authorizationServer_ ??= this.discover(oauth).catch((error) => {
      this.authorizationServer_ = undefined
      throw error
    })
    return this.authorizationServer_
  }

  private async discover(oauth: Oauth) {
    const issuer = new URL(this.options_.issuer)
    const response = await oauth.discoveryRequest(issuer, {
      algorithm: "oidc",
      ...this.requestOptions(oauth),
    })
    return oauth.processDiscoveryResponse(issuer, response)
  }

  private requestOptions(oauth: Oauth) {
    return {
      [oauth.allowInsecureRequests]: isLocalHttp(new URL(this.options_.issuer)),
    }
  }

  private async exchangeCode(
    parameters: URLSearchParams,
    state: string,
    codeVerifier: string,
    nonce: string,
  ) {
    const oauth = await loadOauth()
    const authorizationServer = await this.authorizationServer(oauth)
    const client = { client_id: this.options_.clientId }
    const callback = oauth.validateAuthResponse(
      authorizationServer,
      client,
      parameters,
      state,
    )
    const tokenResponse = await oauth.authorizationCodeGrantRequest(
      authorizationServer,
      client,
      oauth.ClientSecretBasic(this.options_.clientSecret),
      callback,
      this.options_.callbackUrl,
      codeVerifier,
      this.requestOptions(oauth),
    )
    const tokens = await oauth.processAuthorizationCodeResponse(
      authorizationServer,
      client,
      tokenResponse,
      { expectedNonce: nonce, requireIdToken: true },
    )
    await oauth.validateApplicationLevelSignature(
      authorizationServer,
      tokenResponse,
      this.requestOptions(oauth),
    )
    const idToken = oauth.getValidatedIdTokenClaims(tokens)
    if (!idToken) {
      throw new MedusaError(
        MedusaError.Types.UNAUTHORIZED,
        "the token response has no ID token",
      )
    }
    const userInfoResponse = await oauth.userInfoRequest(
      authorizationServer,
      client,
      tokens.access_token,
      this.requestOptions(oauth),
    )
    return oauth.processUserInfoResponse(
      authorizationServer,
      client,
      idToken.sub,
      userInfoResponse,
    )
  }

  private async upsertIdentity(
    authIdentityService: AuthIdentityProviderService,
    entityId: string,
    userMetadata: Record<string, string | undefined>,
  ): Promise<AuthIdentityDTO> {
    try {
      await authIdentityService.retrieve({ entity_id: entityId })
    } catch (error) {
      if ((error as { type?: string }).type !== MedusaError.Types.NOT_FOUND) {
        throw error
      }
      return authIdentityService.create({
        entity_id: entityId,
        user_metadata: userMetadata,
      })
    }
    return authIdentityService.update(entityId, { user_metadata: userMetadata })
  }

  private reject(reason: string, error?: unknown): AuthenticationResponse {
    if (error === undefined) {
      this.logger_.warn(`Authentik sign-in rejected, ${reason}`)
    } else {
      const detail = error instanceof Error ? error.message : String(error)
      this.logger_.error(`Authentik sign-in failed, ${reason}: ${detail}`)
    }
    return { success: false, error: REJECTED }
  }
}

export default AuthentikAuthProvider
