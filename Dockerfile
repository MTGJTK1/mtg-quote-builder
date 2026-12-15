# MT Group Quote Builder — container image.
#
#   docker build -t mtg-quote-builder .                    # the app
#   docker build -t mtg-quote-builder-tools --target tools .  # migrations + seed
#
# Usage (env file, migrations, nginx): docs/DOCKER.md.
# Secrets are never baked in: they come from --env-file at run time.

# The official Node image. Override with --build-arg BASE_IMAGE=… to pull it
# from another registry (e.g. a company mirror).
ARG BASE_IMAGE=node:22-bookworm-slim

# ---- deps: every package, including the dev tools the build needs
FROM ${BASE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# postinstall runs `prisma generate`, which needs the schema and config.
COPY prisma ./prisma
COPY prisma7.config.ts ./
RUN npm ci --include=dev

# ---- build
FROM deps AS build
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# Building imports lib/db, which refuses to start without DATABASE_URL. Nothing
# connects at build time, so a placeholder scoped to this one command is
# enough; it is not baked into any image layer's environment.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npm run build

# ---- tools: `prisma migrate deploy` and the user seed, run on demand
FROM deps AS tools
COPY prisma ./prisma
COPY prisma7.config.ts tsconfig.json ./
COPY lib ./lib
RUN npx prisma generate
USER node
CMD ["npx", "prisma", "migrate", "deploy"]

# ---- runtime: the standalone server only
FROM ${BASE_IMAGE} AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
# /api/health answers 503 when the database is unreachable.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
