# Build from the repo root: docker compose build migrate

FROM node:24.22-alpine
# Prisma needs OpenSSL on Alpine.
RUN apk add --no-cache openssl && corepack enable
ENV PNPM_HOME="/pnpm" PATH="/pnpm:$PATH"
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch

COPY tsconfig.base.json ./
COPY database database
RUN pnpm install --offline --frozen-lockfile --ignore-scripts --filter "@greenwave/database..."
RUN pnpm --filter @greenwave/database generate

USER node
WORKDIR /app/database
CMD ["node_modules/.bin/prisma", "migrate", "deploy"]
