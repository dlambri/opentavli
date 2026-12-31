# Build from the root of the repository: docker compose does it with deploy/compose.yml.
FROM docker.io/library/node:24-alpine AS source
RUN corepack enable
WORKDIR /app
COPY . .

FROM source AS web-build
RUN pnpm install --frozen-lockfile --filter @opentavli/web...
RUN pnpm --filter @opentavli/web build

# Node runs the TypeScript files directly. It does so only outside node_modules, so the workspace
# keeps its shape instead of being packed with `pnpm deploy`.
FROM source AS server-build
RUN pnpm install --prod --frozen-lockfile --filter @opentavli/server...
RUN rm -rf apps/web apps/server/test packages/*/test

FROM docker.io/library/node:24-alpine AS server
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3001
WORKDIR /app
COPY --from=server-build /app .
WORKDIR /app/apps/server
USER node
EXPOSE 3001
HEALTHCHECK --interval=10s --timeout=5s --start-period=30s --retries=6 \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:3001/api/health/ready"]
CMD ["node", "src/main.ts"]

FROM docker.io/library/caddy:2-alpine AS web
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=web-build /app/apps/web/dist /srv
