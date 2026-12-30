FROM node:24-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

# --- web ---
FROM base AS web-build
RUN npm ci
COPY apps/web apps/web
# /api rewrites are fixed at build time (Caddy handles /api in production anyway).
RUN API_INTERNAL_URL=http://api:4200 npm run build -w apps/web

FROM node:24-bookworm-slim AS web
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3200 NEXT_TELEMETRY_DISABLED=1
COPY --from=web-build /app/apps/web/.next/standalone ./
COPY --from=web-build /app/apps/web/.next/static ./apps/web/.next/static
USER node
CMD ["node", "apps/web/server.js"]

# --- api (also runs migrations) ---
FROM base AS api
ENV NODE_ENV=production
RUN npm ci --omit=dev -w @psm/api --include-workspace-root
COPY prisma prisma
COPY prisma.config.ts ./
RUN npx prisma generate
COPY apps/api/src apps/api/src
RUN mkdir -p /data/images && chown node:node /data/images
USER node
CMD ["node", "apps/api/src/server.js"]
