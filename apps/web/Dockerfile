# syntax=docker/dockerfile:1
# Web image: the built SPA served by nginx, which also reverse-proxies the API
# (/api/, /rpc/, /healthz) so the browser talks to a single origin.
# Build from the repository root:
#   docker build -f apps/web/Dockerfile -t howthefuckchess-web .

ARG NODE_IMAGE=node:26-slim
ARG NGINX_IMAGE=nginx:1.29-alpine

FROM ${NODE_IMAGE} AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    CI=true
RUN npm install --global pnpm@12.16.1 turbo@2.11.14 && npm cache clean --force
WORKDIR /repo

FROM base AS pruner
COPY . .
RUN turbo prune web --docker --out-dir /pruned

FROM base AS builder
# Dependency layer: only invalidated when a manifest or the lockfile changes.
COPY --from=pruner /pruned/json/ ./
RUN --mount=type=cache,id=htfc-pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --ignore-scripts --store-dir /pnpm/store
COPY --from=pruner /pruned/full/ ./
# Public, build-time only. Empty (default) = API on the same origin as the SPA.
ARG VITE_SERVER_URL=""
ENV VITE_SERVER_URL=${VITE_SERVER_URL} \
    NODE_ENV=production
RUN pnpm exec varlock codegen --path ./apps/web/ \
 && pnpm --filter web run build

FROM ${NGINX_IMAGE} AS runtime
ENV API_UPSTREAM=server:3000 \
    TRUSTED_PROXY_CIDR=127.0.0.1/32 \
    NGINX_RESOLVER=127.0.0.11 \
    NGINX_ENVSUBST_FILTER="^(API_UPSTREAM|TRUSTED_PROXY_CIDR|NGINX_RESOLVER)$" \
    NGINX_ENVSUBST_OUTPUT_DIR=/etc/nginx/conf.d
RUN rm -f /etc/nginx/conf.d/default.conf
COPY apps/web/nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=builder /repo/apps/web/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD ["wget", "-q", "--spider", "http://127.0.0.1/"]
