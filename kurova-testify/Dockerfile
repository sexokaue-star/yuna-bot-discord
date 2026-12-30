# syntax=docker/dockerfile:1

# Testify — the bot, and the dashboard it serves from the same process.
# Build:  docker build -t testify .
# Run:    docker compose up -d      (see docker-compose.yml and docs/hosting.md)
# Or skip the build: every release is published as ghcr.io/kkkermit/testify for amd64 and arm64.

ARG NODE_VERSION=24-bookworm-slim

# Everything this stage hands on is JavaScript and CSS, so it runs on the builder's own platform even for an arm64 image.
FROM --platform=$BUILDPLATFORM node:${NODE_VERSION} AS build
WORKDIR /app

# `prepare` runs husky, which needs a .git this context lacks, and a build should not run install scripts unreviewed.
COPY package.json package-lock.json ./
COPY shared/package.json ./shared/
COPY dashboard/package.json ./dashboard/
RUN npm ci --ignore-scripts

COPY tsconfig.json tsup.config.ts ./
COPY scripts ./scripts
COPY assets ./assets
COPY src ./src
COPY shared ./shared
# COPY merges rather than replaces, which this depends on: the install above puts React 19 in
# dashboard/node_modules while the root holds 18, and losing it would build a page that cannot mount.
COPY dashboard ./dashboard
# The website's docs are read from these at build time, so the page describes the code it ships with.
COPY README.md .env.example ./
COPY docs ./docs

RUN npm run build

FROM node:${NODE_VERSION} AS runtime
WORKDIR /app
ENV NODE_ENV=production

# The cards fall back to these fonts for symbols, emoji and Chinese, Japanese and Korean names.
RUN apt-get update \
	&& apt-get install --no-install-recommends -y fonts-dejavu-core fonts-noto-color-emoji fonts-wqy-zenhei ca-certificates \
	&& rm -rf /var/lib/apt/lists/*
# The dashboard workspace is build-time only: at runtime the API serves its compiled assets as
# static files, so its React tree never has to be installed.
COPY package.json package-lock.json ./
COPY shared/package.json ./shared/
COPY dashboard/package.json ./dashboard/
# TypeScript is removed by hand: the dashboard's i18next names it as an optional peer, which makes npm install it with
# the production packages although the dashboard is not installed here and nothing at runtime reads it.
RUN npm ci --omit=dev --ignore-scripts --workspace @testify/shared --include-workspace-root \
	&& rm -rf node_modules/typescript \
	&& npm cache clean --force

# `dist/api` resolves the SPA at ../../dashboard/dist, so the two must keep this layout.
COPY --from=build /app/dist ./dist
COPY --from=build /app/shared/dist ./shared/dist
COPY --from=build /app/dashboard/dist ./dashboard/dist
# A copy's testify.config.json, when its repository carries one, since a host building this file (Railway, say) has
# nowhere else to put it. The bracket makes it optional; the legacy builder refuses a pattern that is the only source.
COPY package.json testify.config.jso[n] ./

USER node
EXPOSE 3000
# Asks the bot's own /api/health from inside the container; the start period covers connecting to Discord.
HEALTHCHECK --interval=30s --timeout=10s --start-period=2m --retries=3 CMD ["node", "dist/healthcheck.js"]
CMD ["node", "dist/index.js"]
