# syntax=docker/dockerfile:1.7

FROM oven/bun:1.4.5-alpine AS base
WORKDIR /app

# ---- Dependencies stage ----
FROM base AS deps
COPY package.json bun.lock* ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY packages/shared/package.json ./packages/shared/
COPY packages/validation/package.json ./packages/validation/
COPY packages/api-client/package.json ./packages/api-client/
RUN bun install

# ---- Development stage (hot reload with volume mount) ----
FROM deps AS dev
ENV NODE_ENV=development
EXPOSE 3000
CMD ["bun", "--hot", "apps/api/src/index.ts"]

# ---- Build stage ----
FROM deps AS builder
COPY tsconfig.base.json tsconfig.json drizzle.config.ts ./
COPY packages ./packages
COPY drizzle ./drizzle
COPY apps/api ./apps/api
RUN bun build apps/api/src/index.ts --outdir apps/api/dist --target bun --sourcemap=external --external sharp \
  && bun build drizzle/migrate.ts --outfile apps/api/dist/migrate.js --target bun \
  && bun build drizzle/seed/index.ts --outfile apps/api/dist/seed.js --target bun \
  && bun build drizzle/seed/bootstrap-admin.ts --outfile apps/api/dist/bootstrap-admin.js --target bun

# ---- Production runtime (non-root, no source mount) ----
FROM oven/bun:1.4.5-alpine AS prod
WORKDIR /app
ENV NODE_ENV=production

RUN apk add --no-cache wget libstdc++

COPY --from=builder --chown=bun:bun /app/apps/api/dist ./dist
COPY --from=builder --chown=bun:bun /app/node_modules/sharp ./node_modules/sharp
COPY --from=builder --chown=bun:bun /app/node_modules/@img ./node_modules/@img
COPY --from=builder --chown=bun:bun /app/node_modules/detect-libc ./node_modules/detect-libc
COPY --from=builder --chown=bun:bun /app/node_modules/semver ./node_modules/semver
COPY --from=builder --chown=bun:bun /app/drizzle/migrations ./drizzle/migrations
COPY --from=builder --chown=bun:bun /app/package.json ./package.json

USER bun
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

CMD ["bun", "run", "dist/index.js"]
