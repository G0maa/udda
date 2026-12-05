FROM node:24-alpine AS build
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# The workspace packages' manifests (layers).
COPY layers/platform/package.json layers/platform/
COPY layers/ui/package.json layers/ui/
COPY layers/notifications/package.json layers/notifications/
RUN pnpm install --frozen-lockfile
COPY . .
# `nuxt prepare` ran as postinstall before the sources were copied: regenerate .nuxt/tsconfig*.json with the layers'
# aliases, which the Vue SFC compiler needs to resolve imported prop types.
RUN pnpm exec nuxt prepare && pnpm build

FROM node:24-alpine AS base
WORKDIR /app
# Timestamp columns are `timestamp without time zone` holding UTC; node-postgres reads them in the process time zone.
ENV NODE_ENV=production NITRO_PORT=3000 TZ=UTC
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]

# CI: `docker build --target prebuilt --build-context output=.output .` packages the build job's `.output`.
FROM base AS prebuilt
COPY --from=output . ./.output

FROM base AS runtime
COPY --from=build /app/.output ./.output
