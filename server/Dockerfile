FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY server/package.json server/package.json
COPY web/package.json web/package.json
RUN pnpm install --frozen-lockfile

FROM deps AS builder
COPY server server
RUN pnpm --filter @relay/api db:generate && pnpm --filter @relay/api build

FROM node:22-alpine AS runner
RUN corepack enable && addgroup --system --gid 1001 relay && adduser --system --uid 1001 relay
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/package.json /app/pnpm-lock.yaml /app/pnpm-workspace.yaml ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/server/package.json ./server/package.json
COPY --from=builder /app/server/node_modules ./server/node_modules
COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/server/prisma ./server/prisma
USER relay
EXPOSE 4000
CMD ["sh", "-c", "cd server && pnpm exec prisma migrate deploy && node dist/server.js"]
