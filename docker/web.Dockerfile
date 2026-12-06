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

# ---- Development stage (Vite HMR with volume mount) ----
FROM deps AS dev
ENV NODE_ENV=development
EXPOSE 5173
CMD ["bun", "run", "--cwd", "apps/web", "dev"]

# ---- Production static build ----
FROM deps AS builder
COPY tsconfig.base.json tsconfig.json ./
COPY packages ./packages
COPY apps/web ./apps/web
RUN bun run --cwd apps/web build

# ---- Production Caddy Reverse Proxy + Static Frontend ----
FROM caddy:2.9.1-alpine AS prod
COPY --from=builder /app/apps/web/dist /srv/web
COPY docker/caddy/Caddyfile.prod /etc/caddy/Caddyfile
EXPOSE 80 443
