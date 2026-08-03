# syntax=docker/dockerfile:1

# Matches the node engines constraint in package.json (next >=20.9,
# prisma ^20.19||^22.12||>=24) and CI's actions/setup-node version.
ARG NODE_VERSION=22-alpine

# ---- deps: install once, reused by builder unless package*.json changes ----
FROM node:${NODE_VERSION} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# package.json pins `allowScripts` for prisma/sharp/esbuild/unrs-resolver's
# install-time binary downloads — npm ci honors it non-interactively.
RUN npm ci

# ---- builder: generate the Prisma client and produce the standalone build ----
FROM node:${NODE_VERSION} AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Build-time-only placeholders: nothing in this stage opens a DB connection
# (Prisma's `pg` driver adapter connects lazily), but route-handler modules
# are imported during `next build`'s page-data collection and read these
# eagerly at import time, so real-looking values are enough to satisfy them.
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build?schema=public" \
    APP_DATABASE_URL="postgresql://build:build@localhost:5432/build?schema=public" \
    SESSION_SECRET="docker-build-placeholder-not-a-real-secret" \
    NODE_ENV=production
RUN npx prisma generate
RUN npm run build

# ---- runner: minimal image, only the standalone trace output ----
FROM node:${NODE_VERSION} AS runner
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0

RUN addgroup -S nodejs && adduser -S nextjs -G nodejs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://localhost:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
