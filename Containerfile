FROM docker.io/oven/bun:1.4.5 AS bun
FROM docker.io/oven/bun:1.4.5 AS production-dependencies
WORKDIR /src/app
COPY app/package.json app/bun.lock ./
RUN bun install --frozen-lockfile --production

FROM docker.io/library/node:24-bookworm-slim AS build
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /src/app
COPY app/package.json app/bun.lock ./
RUN bun install --frozen-lockfile
COPY site.config.json ../site.config.json
COPY app/ ./
ARG REVISION=local
RUN bun run build && node -e 'process.stdout.write(JSON.stringify({commit: process.argv[1]}) + "\n")' "$REVISION" > dist/release.json

FROM docker.io/library/node:24-bookworm-slim
LABEL org.opencontainers.image.source="https://github.com/MarcioBulla/MySample"
WORKDIR /app
COPY app/server ./server
COPY app/src/chemical-formula.mjs ./src/chemical-formula.mjs
COPY --from=production-dependencies /src/app/node_modules ./node_modules
COPY --from=build /src/app/dist/ ./dist/
USER 1000:1000
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD ["node", "-e", "fetch('http://127.0.0.1:8080/api/auth/status').then(r=>{if(!r.ok)process.exitCode=1}).catch(()=>{process.exitCode=1})"]
ENTRYPOINT ["node", "/app/server/index.mjs"]
