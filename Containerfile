FROM docker.io/oven/bun:1.4.5 AS bun
FROM docker.io/library/node:24-bookworm-slim AS build
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /src/app
COPY app/package.json app/bun.lock ./
RUN bun install --frozen-lockfile
COPY site.config.json ../site.config.json
COPY app/ ./
ARG REVISION=local
RUN bun run build && node -e 'process.stdout.write(JSON.stringify({commit: process.argv[1]}) + "\n")' "$REVISION" > dist/release.json

FROM docker.io/library/nginx:alpine
COPY quadlet/nginx.conf /etc/nginx/nginx.conf
COPY --from=build /src/app/dist/ /usr/share/nginx/html/
USER 101:101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/release.json"]
ENTRYPOINT ["/usr/sbin/nginx", "-g", "daemon off;"]
