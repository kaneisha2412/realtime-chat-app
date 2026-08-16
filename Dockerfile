FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY server/package.json server/package.json
COPY web/package.json web/package.json
RUN pnpm install --frozen-lockfile

FROM deps AS builder
ARG NEXT_PUBLIC_API_URL=""
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV STATIC_EXPORT=true
COPY server server
COPY web web
RUN pnpm --filter @relay/api db:generate \
  && pnpm --filter @relay/api build \
  && pnpm --filter @relay/web build

FROM node:22-alpine AS runner
RUN corepack enable \
  && addgroup --system --gid 1001 relay \
  && adduser --system --uid 1001 relay
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=10000
ENV WEB_DIST_PATH=/app/web/out
COPY --from=builder /app/package.json /app/pnpm-lock.yaml /app/pnpm-workspace.yaml ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/server/package.json ./server/package.json
COPY --from=builder /app/server/node_modules ./server/node_modules
COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/server/prisma ./server/prisma
COPY --from=builder /app/web/out ./web/out
USER relay
EXPOSE 10000
CMD ["sh", "-c", "./server/node_modules/.bin/prisma migrate deploy --schema=./server/prisma/schema.prisma && node ./server/dist/server.js"]
