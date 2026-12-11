# syntax=docker/dockerfile:1
# API server image. Build from the repository root:
#   docker build -f apps/server/Dockerfile -t howthefuckchess-server .
# The same image runs migrations: `node dist/migrate.mjs`.

ARG NODE_IMAGE=node:26-slim

FROM ${NODE_IMAGE} AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    CI=true
RUN npm install --global pnpm@12.16.1 turbo@2.11.14 && npm cache clean --force
WORKDIR /repo

# Reduce the monorepo to the server and the workspace packages it depends on.
FROM base AS pruner
COPY . .
RUN turbo prune server --docker --out-dir /pruned

FROM base AS builder
# Dependency layer: only invalidated when a manifest or the lockfile changes.
COPY --from=pruner /pruned/json/ ./
RUN --mount=type=cache,id=htfc-pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --ignore-scripts --store-dir /pnpm/store
COPY --from=pruner /pruned/full/ ./
RUN pnpm exec varlock codegen --path ./apps/server/ \
 && pnpm exec varlock codegen --path ./packages/db/ \
 && pnpm --filter server run build
# Production dependencies only (workspace packages are already bundled into dist).
RUN --mount=type=cache,id=htfc-pnpm-store,target=/pnpm/store \
    pnpm --filter server deploy --prod --legacy --store-dir /pnpm/store /deploy \
 && rm -rf /deploy/src /deploy/dist /deploy/tsconfig.json /deploy/tsdown.config.ts /deploy/bunfig.toml \
 && cp -R apps/server/dist /deploy/dist \
 && cp apps/server/.env.schema /deploy/.env.schema

FROM ${NODE_IMAGE} AS runtime
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    NO_COLOR=1
WORKDIR /app
COPY --from=builder --chown=root:root /deploy ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT || 3000}/healthz`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "dist/index.mjs"]
