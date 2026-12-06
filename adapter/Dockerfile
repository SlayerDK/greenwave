# Build from the repo root: docker build -f adapter/Dockerfile .
# Same as the other Dockerfiles up to pnpm fetch, so the images share those layers.

FROM node:24.22-alpine
RUN apk add --no-cache openssl && corepack enable
ENV PNPM_HOME="/pnpm" PATH="/pnpm:$PATH"
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch

COPY tsconfig.base.json ./
COPY shared shared
COPY adapter adapter
# Skip the root install scripts, the adapter doesn't need the Prisma client.
RUN pnpm install --offline --frozen-lockfile --ignore-scripts --filter "@greenwave/adapter..."

USER node
WORKDIR /app/adapter
CMD ["node", "--import", "tsx", "src/main.ts"]
