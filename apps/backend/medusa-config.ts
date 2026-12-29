import { loadEnv, defineConfig } from '@medusajs/framework/utils'

loadEnv(process.env.NODE_ENV || 'development', process.cwd())

const authentikProviders = process.env.AUTHENTIK_ISSUER
  ? [
      {
        resolve: './src/modules/authentik',
        id: 'authentik',
        options: {
          issuer: process.env.AUTHENTIK_ISSUER,
          clientId: process.env.AUTHENTIK_CLIENT_ID,
          clientSecret: process.env.AUTHENTIK_CLIENT_SECRET,
          callbackUrl: process.env.AUTHENTIK_CALLBACK_URL,
          allowedGroup: process.env.AUTHENTIK_ALLOWED_GROUP,
        },
      },
    ]
  : []

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET,
      cookieSecret: process.env.COOKIE_SECRET,
      authMethodsPerActor: {
        user: ['emailpass', ...authentikProviders.map(({ id }) => id)],
        customer: ['emailpass'],
      },
    }
  },
  modules: [
    { resolve: './src/modules/social' },
    { resolve: './src/modules/product-model' },
    {
      resolve: '@medusajs/medusa/auth',
      options: {
        providers: [
          { resolve: '@medusajs/medusa/auth-emailpass', id: 'emailpass' },
          ...authentikProviders,
        ],
      },
    },
    {
      resolve: '@medusajs/medusa/file',
      options: {
        providers: [
          {
            resolve: '@medusajs/medusa/file-local',
            id: 'local',
            options: {
              backend_url:
                process.env.FILE_BACKEND_URL || 'http://localhost:9000/static',
            },
          },
        ],
      },
    },
  ]
})
