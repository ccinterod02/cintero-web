FROM node:22-bookworm-slim@sha256:bb1bfa8eeb0ecbb463fc52f1b689d147b73f53cc57ab6cf0d22eb27504e27070 AS builder
ARG PNPM_VERSION=12.28.0
ENV CI=true
RUN corepack enable && corepack prepare pnpm@${PNPM_VERSION} --activate
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/backend/package.json apps/backend/package.json
COPY apps/storefront/package.json apps/storefront/package.json
RUN pnpm install --frozen-lockfile --filter @dtc/backend...
COPY apps/backend apps/backend
RUN pnpm --filter @dtc/backend build
RUN pnpm --filter @dtc/backend deploy --prod --legacy /prod

FROM node:22-bookworm-slim@sha256:bb1bfa8eeb0ecbb463fc52f1b689d147b73f53cc57ab6cf0d22eb27504e27070 AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=builder --chown=node:node /prod/node_modules ./node_modules
COPY --from=builder --chown=node:node /repo/apps/backend/.medusa/server ./
RUN mkdir -p /app/static && chown node:node /app/static
USER node
EXPOSE 9000
CMD ["node_modules/.bin/medusa", "start"]
